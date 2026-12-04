using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Cat.Care.Api.Controllers;
using CatCare.Core.Entities;
using CatCare.Core.Enums;
using CatCare.Infrastructure.Data;
using CatCare.Infrastructure.Identity;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Xunit;

namespace CatCare.Tests;

public sealed class ArticleSubmissionAuthorizationTests
{
    [Fact]
    public async Task Submission_management_endpoints_reject_anonymous_and_author_users()
    {
        using var app = await CreateApp();
        var requests = new (HttpMethod Method, string Path, object? Body)[]
        {
            (HttpMethod.Post, "/api/articles", CreateRequest()),
            (HttpMethod.Get, "/api/articles/mine?page=1&pageSize=50", null),
            (HttpMethod.Post, "/api/articles/1/submit", null),
            (HttpMethod.Post, "/api/articles/1/revisions", null),
            (HttpMethod.Put, "/api/articles/1/revisions/1", UpdateRequest()),
            (HttpMethod.Get, "/api/articles/1/revisions/1", null),
            (HttpMethod.Get, "/api/articles/1/revisions/1/reviews", null),
            (HttpMethod.Get, "/api/articles/1/revisions", null),
            (HttpMethod.Get, "/api/admin/reviews/pending", null),
            (HttpMethod.Post, "/api/admin/publishing/export", null)
        };

        using var anonymous = app.CreateClient();
        foreach (var request in requests)
            Assert.Equal(HttpStatusCode.Unauthorized, (await Send(anonymous, request)).StatusCode);

        using var author = app.CreateClient();
        author.DefaultRequestHeaders.Add("X-Test-Role", "Author");
        foreach (var request in requests)
            Assert.Equal(HttpStatusCode.Forbidden, (await Send(author, request)).StatusCode);

        var registration = await anonymous.PostAsJsonAsync("/api/auth/register", new { email = "person@example.test", password = "not-used" });
        Assert.Equal(HttpStatusCode.NotFound, registration.StatusCode);
    }

    [Fact]
    public async Task Administrator_can_create_submit_review_publish_and_export_contributor_submission()
    {
        using var app = await CreateApp();
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var category = new ArticleCategory { Name = "Cat Health", Slug = "cat-health" };
        db.ArticleCategories.Add(category);
        db.Users.Add(new ApplicationUser
        {
            Id = "test-admin",
            UserName = "test-admin",
            NormalizedUserName = "TEST-ADMIN",
            Email = "admin@example.test",
            NormalizedEmail = "ADMIN@EXAMPLE.TEST",
            DisplayName = "Editorial Admin"
        });
        await db.SaveChangesAsync();

        using var client = app.CreateClient();
        client.DefaultRequestHeaders.Add("X-Test-Role", "Administrator");
        var create = await client.PostAsJsonAsync("/api/articles", CreateRequest(category.CategoryId));
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var created = await create.Content.ReadFromJsonAsync<CreatedSubmission>();
        Assert.NotNull(created);

        var edit = await client.PutAsJsonAsync($"/api/articles/{created!.ArticleId}/revisions/{created.RevisionId}", UpdateRequest());
        Assert.Equal(HttpStatusCode.OK, edit.StatusCode);

        var revision = await db.ArticleRevisions.Include(item => item.References).SingleAsync(item => item.RevisionId == created.RevisionId);
        var article = await db.Articles.SingleAsync(item => item.ArticleId == created.ArticleId);
        Assert.Equal("Leela Sen", article.ContributorName);
        Assert.Equal("Community cat rescuer", article.ContributorBackground);
        Assert.Equal("leela.private@example.test", article.ContributorEmail);
        Assert.Equal("Leela works with community rescue groups.", article.ContributorBio);
        Assert.Null(revision.ContributorName);
        Assert.Null(revision.ContributorEmail);
        Assert.Single(revision.References);
        Assert.Equal("Updated feline care guide", revision.References.Single().Title);

        var list = await client.GetFromJsonAsync<SubmissionList>("/api/articles/mine?page=1&pageSize=50");
        Assert.Contains(list!.Articles, article => article.ArticleId == created.ArticleId && article.ContributorName == "Leela Sen");
        Assert.Contains(list.Articles, article => article.ContributorEmail == "leela.private@example.test");

        var draftExport = await client.PostAsync("/api/admin/publishing/export", null);
        Assert.Equal(HttpStatusCode.OK, draftExport.StatusCode);
        var exportDirectory = app.Services.GetRequiredService<IConfiguration>()["StaticPublishing:OutputDirectory"]!;
        Assert.DoesNotContain("Leela Sen", await File.ReadAllTextAsync(Path.Combine(exportDirectory, "articles", "index.json")));

        var submission = await client.PostAsync($"/api/articles/{created.ArticleId}/submit", null);
        Assert.Equal(HttpStatusCode.OK, submission.StatusCode);
        await db.Entry(revision).ReloadAsync();
        Assert.Equal(ArticleRevisionStatus.PendingReview, revision.Status);

        var pending = await client.GetFromJsonAsync<PendingList>("/api/admin/reviews/pending");
        Assert.Contains(pending!.Reviews, item => item.RevisionId == created.RevisionId && item.ContributorName == "Leela Sen");

        var approval = await client.PostAsJsonAsync($"/api/admin/reviews/{created.RevisionId}/approve", new { comments = "Reviewed and approved." });
        Assert.Equal(HttpStatusCode.OK, approval.StatusCode);
        await db.Entry(revision).ReloadAsync();
        await db.Entry(article).ReloadAsync();
        Assert.Equal(ArticleRevisionStatus.Approved, revision.Status);
        Assert.Equal(ArticleStatus.Published, article.Status);
        Assert.Equal(revision.RevisionId, article.PublishedRevisionId);

        var export = await client.PostAsync("/api/admin/publishing/export", null);
        Assert.Equal(HttpStatusCode.OK, export.StatusCode);
        var index = await File.ReadAllTextAsync(Path.Combine(exportDirectory, "articles", "index.json"));
        Assert.Contains("Leela Sen", index);
        Assert.Contains("Community cat rescuer", index);
        Assert.Contains("Updated feline care guide", index);
        Assert.DoesNotContain("leela.private@example.test", index);
        Assert.DoesNotContain("contributorEmail", index);

        var publicArticle = await client.GetStringAsync($"/api/articles/{created.Slug}");
        Assert.Contains("Leela Sen", publicArticle);
        Assert.Contains("Updated feline care guide", publicArticle);
        Assert.DoesNotContain("leela.private@example.test", publicArticle);

        var newRevisionResponse = await client.PostAsync($"/api/articles/{created.ArticleId}/revisions", null);
        Assert.Equal(HttpStatusCode.Created, newRevisionResponse.StatusCode);
        var newRevision = await newRevisionResponse.Content.ReadFromJsonAsync<CreatedRevision>();
        Assert.NotNull(newRevision);
        var metadataAfterRevision = await db.Articles.AsNoTracking().SingleAsync(item => item.ArticleId == created.ArticleId);
        Assert.Equal("Leela Sen", metadataAfterRevision.ContributorName);
        Assert.Equal("Community cat rescuer", metadataAfterRevision.ContributorBackground);
        Assert.Equal("leela.private@example.test", metadataAfterRevision.ContributorEmail);
        Assert.Equal("Leela works with community rescue groups.", metadataAfterRevision.ContributorBio);

        var contentOnlyEdit = await client.PutAsJsonAsync($"/api/articles/{created.ArticleId}/revisions/{newRevision!.RevisionId}", UpdateContentOnlyRequest());
        Assert.Equal(HttpStatusCode.OK, contentOnlyEdit.StatusCode);
        var metadataAfterContentEdit = await db.Articles.AsNoTracking().SingleAsync(item => item.ArticleId == created.ArticleId);
        Assert.Equal("Leela Sen", metadataAfterContentEdit.ContributorName);
        Assert.Equal("Community cat rescuer", metadataAfterContentEdit.ContributorBackground);
        Assert.Equal("leela.private@example.test", metadataAfterContentEdit.ContributorEmail);
        Assert.Equal("Leela works with community rescue groups.", metadataAfterContentEdit.ContributorBio);
    }

    private static object CreateRequest(int categoryId = 1) => new
    {
        title = "Keeping rescued cats hydrated",
        summary = "Practical ways to encourage safe water intake.",
        contentMarkdown = "Cats benefit from clean water bowls placed in calm, accessible areas throughout the home.",
        categoryId,
        contributorName = "Leela Sen",
        contributorBackground = "Community cat rescuer",
        contributorEmail = "leela.private@example.test",
        contributorBio = "Leela cares for rescued cats.",
        references = new[] { new { title = "Feline care guide", sourceName = "MewsPaper reference library", sourceUrl = "https://example.test/feline-care" } }
    };

    private static object UpdateRequest() => new
    {
        title = "Keeping rescued cats hydrated",
        summary = "Practical ways to encourage safe water intake.",
        contentMarkdown = "An edited article draft that remains long enough for validation.",
        contributorName = "Leela Sen",
        contributorBackground = "Community cat rescuer",
        contributorEmail = "leela.private@example.test",
        contributorBio = "Leela works with community rescue groups.",
        references = new[] { new { title = "Updated feline care guide", sourceName = "MewsPaper reference library", sourceUrl = "https://example.test/feline-care-updated" } }
    };

    private static object UpdateContentOnlyRequest() => new
    {
        title = "Keeping rescued cats hydrated",
        summary = "Practical ways to encourage safe water intake.",
        contentMarkdown = "A later article revision edited without resending contributor identity.",
        contributorName = "",
        references = new[] { new { title = "Feline care guide", sourceName = "MewsPaper reference library", sourceUrl = "https://example.test/feline-care" } }
    };

    private static async Task<HttpResponseMessage> Send(HttpClient client, (HttpMethod Method, string Path, object? Body) request)
    {
        using var message = new HttpRequestMessage(request.Method, request.Path);
        if (request.Body is not null) message.Content = JsonContent.Create(request.Body);
        return await client.SendAsync(message);
    }

    private static async Task<TestServer> CreateApp()
    {
        var directory = Path.Combine(Path.GetTempPath(), $"catcare-submission-auth-{Guid.NewGuid():N}");
        Directory.CreateDirectory(directory);
        var builder = new WebHostBuilder()
            .ConfigureAppConfiguration(config => config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["StaticPublishing:OutputDirectory"] = Path.Combine(directory, "content"),
                ["StaticPublishing:SiteUrl"] = "https://mews.example"
            }))
            .ConfigureServices(services =>
            {
                services.AddRouting();
                services.AddDbContext<ApplicationDbContext>(options => options.UseSqlite($"Data Source={Path.Combine(directory, "test.db")}"));
                services.AddAuthentication("Test").AddScheme<AuthenticationSchemeOptions, HeaderAuthHandler>("Test", _ => { });
                services.AddAuthorization();
                services.AddControllers().AddApplicationPart(typeof(ArticlesController).Assembly);
            })
            .Configure(app => { app.UseRouting(); app.UseAuthentication(); app.UseAuthorization(); app.UseEndpoints(endpoints => endpoints.MapControllers()); });
        var server = new TestServer(builder);
        await server.Services.GetRequiredService<ApplicationDbContext>().Database.EnsureCreatedAsync();
        return server;
    }

    private sealed record CreatedSubmission(int ArticleId, int RevisionId, string Slug);
    private sealed record CreatedRevision(int RevisionId, int ArticleId, int RevisionNumber, ArticleRevisionStatus Status);
    private sealed record SubmissionList(List<SubmissionListItem> Articles);
    private sealed record SubmissionListItem(int ArticleId, string? ContributorName, string? ContributorEmail);
    private sealed record PendingList(List<PendingItem> Reviews);
    private sealed record PendingItem(int RevisionId, string? ContributorName);

    private sealed class HeaderAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
        : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
    {
        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            var role = Request.Headers["X-Test-Role"].ToString();
            if (string.IsNullOrEmpty(role)) return Task.FromResult(AuthenticateResult.NoResult());
            var id = role == "Administrator" ? "test-admin" : "test-author";
            var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, id), new Claim(ClaimTypes.Role, role)], "Test");
            return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), "Test")));
        }
    }
}
