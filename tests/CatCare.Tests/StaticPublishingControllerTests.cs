using Cat.Care.Api.Controllers;
using CatCare.Core.Entities;
using CatCare.Core.Enums;
using CatCare.Infrastructure.Data;
using CatCare.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace CatCare.Tests;

public sealed class StaticPublishingControllerTests : IDisposable
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");
    private readonly string _directory = Path.Combine(Path.GetTempPath(), $"mewspaper-tests-{Guid.NewGuid():N}");
    private readonly ApplicationDbContext _db;

    public StaticPublishingControllerTests()
    {
        _connection.Open();
        _db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite(_connection).Options);
        _db.Database.EnsureCreated();
    }

    [Fact]
    public async Task Export_OnlyExportsPublishedRevisionAndSerializesContent()
    {
        var publishedArticle = await SeedArticle("published-cat", ArticleStatus.Published, true, "Public café & care", "# Hello\n\nCats", "{\"type\":\"doc\",\"text\":\"猫\"}", true);
        var publishedRevision = await _db.ArticleRevisions.SingleAsync(r => r.ArticleId == publishedArticle.ArticleId && r.RevisionNumber == 1);
        publishedArticle.ContributorName = "Asha Rao";
        publishedArticle.ContributorBackground = "Community cat rescuer";
        publishedArticle.ContributorEmail = "private-contributor@example.test";
        publishedArticle.ContributorBio = "Asha cares for rescued cats.";
        publishedRevision.ContributorName = "Stale revision-level name";
        publishedRevision.ContributorEmail = "stale-private@example.test";
        publishedRevision.FeaturedImagePath = "/images/articles/cat.png";
        publishedRevision.FeaturedImageAlt = "A cat in a sunny window";
        publishedRevision.FeaturedImageCaption = "Afternoon nap";
        publishedRevision.FeaturedImageCredit = "Photo by Asha";
        _db.ArticleReferences.Add(new ArticleReference { RevisionId = publishedRevision.RevisionId, Title = "Cat nutrition guidance", SourceName = "Veterinary reference", SourceUrl = "https://example.test/cat-nutrition" });
        var approvedUnpublished = await SeedArticle("approved-unpublished-cat", ArticleStatus.Draft, true, "Approved but not published", "should remain private", null, false);
        await SeedArticle("pending-published-pointer", ArticleStatus.Published, true, "Pending revision cannot publish", "must not be public", null, false, ArticleRevisionStatus.PendingReview);
        await SeedArticle("draft-cat", ArticleStatus.Draft, false, "Draft", "secret", null, false);
        await SeedArticle("pending-cat", ArticleStatus.Draft, false, "Pending", "secret", null, false, ArticleRevisionStatus.PendingReview);
        await SeedArticle("rejected-cat", ArticleStatus.Draft, false, "Rejected", "secret", null, false, ArticleRevisionStatus.Rejected);
        await _db.SaveChangesAsync();

        var persistedArticle = await _db.Articles.AsNoTracking().SingleAsync(a => a.Slug == "published-cat");
        var persistedRevisions = await _db.ArticleRevisions.AsNoTracking().Where(r => r.ArticleId == persistedArticle.ArticleId).OrderBy(r => r.RevisionNumber).ToListAsync();
        Assert.Equal(ArticleStatus.Published, persistedArticle.Status);
        Assert.Equal(persistedRevisions[0].RevisionId, persistedArticle.PublishedRevisionId);
        Assert.Equal(ArticleRevisionStatus.Approved, persistedRevisions[0].Status);
        Assert.Equal(ArticleRevisionStatus.Draft, persistedRevisions[1].Status);
        Assert.Equal("Public café & care", persistedRevisions[0].Title);
        Assert.All(persistedRevisions, revision => Assert.Equal(persistedArticle.ArticleId, revision.ArticleId));
        Assert.Equal(persistedArticle.PublishedRevisionId, persistedRevisions[0].RevisionId);
        Assert.Equal("NEWER DRAFT PRIVATE", persistedRevisions[1].Title);
        Assert.Equal(ArticleStatus.Draft, approvedUnpublished.Status);
        Assert.NotNull(approvedUnpublished.PublishedRevisionId);
        var approvedFromDatabase = await _db.ArticleRevisions.AsNoTracking().SingleAsync(r => r.RevisionId == persistedArticle.PublishedRevisionId);
        Assert.Equal("Public café & care", approvedFromDatabase.Title);

        var result = await Controller().Export(CancellationToken.None);
        Assert.IsType<OkObjectResult>(result);
        var index = await File.ReadAllTextAsync(Path.Combine(_directory, "articles", "index.json"));
        Assert.True(index.Contains("published-cat"), index);
        using var exportedIndex = System.Text.Json.JsonDocument.Parse(index);
        var exportedArticle = exportedIndex.RootElement.EnumerateArray().Single(item => item.GetProperty("slug").GetString() == "published-cat");
        Assert.Equal("Public café & care", exportedArticle.GetProperty("title").GetString());
        Assert.Equal("猫", exportedArticle.GetProperty("contentJson").GetString() is { } contentJson
            ? System.Text.Json.JsonDocument.Parse(contentJson).RootElement.GetProperty("text").GetString()
            : null);
        Assert.Equal("# Hello\n\nCats", exportedArticle.GetProperty("contentMarkdown").GetString());
        Assert.Equal("Asha Rao", exportedArticle.GetProperty("contributorName").GetString());
        Assert.Equal("Community cat rescuer", exportedArticle.GetProperty("contributorBackground").GetString());
        Assert.Equal("Asha cares for rescued cats.", exportedArticle.GetProperty("contributorBio").GetString());
        Assert.Equal("/images/articles/cat.png", exportedArticle.GetProperty("featuredImage").GetString());
        Assert.Equal("A cat in a sunny window", exportedArticle.GetProperty("featuredImageAlt").GetString());
        Assert.Equal("Afternoon nap", exportedArticle.GetProperty("featuredImageCaption").GetString());
        Assert.Equal("Photo by Asha", exportedArticle.GetProperty("featuredImageCredit").GetString());
        Assert.DoesNotContain("Stale revision-level name", index);
        Assert.DoesNotContain("stale-private@example.test", index);
        Assert.Equal("Cat nutrition guidance", exportedArticle.GetProperty("references")[0].GetProperty("title").GetString());
        Assert.DoesNotContain("contributorEmail", index);
        Assert.DoesNotContain("private-contributor@example.test", index);
        Assert.DoesNotContain("Approved but not published", index);
        Assert.DoesNotContain("Pending revision cannot publish", index);
        Assert.DoesNotContain("Draft", index);
        Assert.DoesNotContain("Pending", index);
        Assert.DoesNotContain("Rejected", index);
        Assert.Contains("https://mews.example/articles/published-cat", await File.ReadAllTextAsync(Path.Combine(_directory, "sitemap.xml")));
    }

    [Fact]
    public async Task Export_RemovesPreviouslyPublishedArticleAfterUnpublishing()
    {
        var article = await SeedArticle("gone-cat", ArticleStatus.Published, true, "Public", "content", null, true);
        await _db.SaveChangesAsync();
        await Controller().Export(CancellationToken.None);
        Assert.True(File.Exists(Path.Combine(_directory, "articles", "gone-cat.json")));
        article.Status = ArticleStatus.Draft;
        await _db.SaveChangesAsync();
        await Controller().Export(CancellationToken.None);
        Assert.False(File.Exists(Path.Combine(_directory, "articles", "gone-cat.json")));
        Assert.DoesNotContain("gone-cat", await File.ReadAllTextAsync(Path.Combine(_directory, "sitemap.xml")));
    }

    [Fact]
    public async Task Export_RejectsInvalidSlugAndLeavesExistingOutput()
    {
        await SeedArticle("../escape", ArticleStatus.Published, true, "Bad", "content", null, true);
        await _db.SaveChangesAsync();
        Directory.CreateDirectory(Path.Combine(_directory, "articles"));
        await File.WriteAllTextAsync(Path.Combine(_directory, "articles", "keep.json"), "old");
        var result = await Controller().Export(CancellationToken.None);
        Assert.IsType<ObjectResult>(result);
        Assert.Equal(422, ((ObjectResult)result).StatusCode);
        Assert.Equal("old", await File.ReadAllTextAsync(Path.Combine(_directory, "articles", "keep.json")));
        Assert.False(File.Exists(Path.Combine(Path.GetDirectoryName(_directory)!, "escape.json")));
    }

    [Fact]
    public async Task Export_WritesCategoryAndRelationshipsIncludingEmptyCategories()
    {
        await SeedArticle("topic-cat", ArticleStatus.Published, true, "Topic", "content", null, true);
        await _db.SaveChangesAsync();
        await Controller().Export(CancellationToken.None);
        var categories = await File.ReadAllTextAsync(Path.Combine(_directory, "categories.json"));
        Assert.Contains("Nutrition", categories);
        Assert.Contains("nutrition", categories);
        Assert.Contains("Empty", categories);
        Assert.Contains("\"articleCount\": 1", categories);
    }

    private StaticPublishingController Controller() => new(_db, new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["StaticPublishing:OutputDirectory"] = _directory,
        ["StaticPublishing:SiteUrl"] = "https://mews.example"
    }).Build());

    private async Task<Article> SeedArticle(string slug, ArticleStatus status, bool hasPublishedRevision, string title, string markdown, string? json, bool withDraft, ArticleRevisionStatus revisionStatus = ArticleRevisionStatus.Approved)
    {
        const string authorId = "test-author";
        if (!await _db.Users.AnyAsync(user => user.Id == authorId))
            _db.Users.Add(new ApplicationUser { Id = authorId, UserName = "test-author", NormalizedUserName = "TEST-AUTHOR", Email = "test@example.test", NormalizedEmail = "TEST@EXAMPLE.TEST", DisplayName = "Test Author" });
        var category = await _db.ArticleCategories.FirstOrDefaultAsync(x => x.Slug == "nutrition");
        if (category is null)
        {
            category = new ArticleCategory { Name = "Nutrition", Slug = "nutrition", Description = "Food" };
            _db.ArticleCategories.Add(category);
            _db.ArticleCategories.Add(new ArticleCategory { Name = "Empty", Slug = "empty" });
            await _db.SaveChangesAsync();
        }
        var article = new Article { CategoryId = category.CategoryId, Category = category, AuthorId = authorId, Slug = slug, Status = status, PublishedAt = hasPublishedRevision ? DateTime.UtcNow : null };
        var published = new ArticleRevision { Article = article, RevisionNumber = 1, Title = title, Summary = "excerpt", ContentMarkdown = markdown, ContentJson = json, Status = revisionStatus };
        article.Revisions.Add(published);
        _db.Articles.Add(article);
        await _db.SaveChangesAsync();
        if (hasPublishedRevision) { article.PublishedRevisionId = published.RevisionId; await _db.SaveChangesAsync(); }
        if (withDraft)
        {
            var draft = new ArticleRevision { ArticleId = article.ArticleId, RevisionNumber = 2, Title = "NEWER DRAFT PRIVATE", Summary = "draft", ContentMarkdown = "draft private", ContributorName = "Unpublished Contributor", ContributorEmail = "draft-private@example.test", Status = ArticleRevisionStatus.Draft };
            _db.ArticleRevisions.Add(draft);
        }
        return article;
    }

    public void Dispose() { _db.Dispose(); _connection.Dispose(); if (Directory.Exists(_directory)) Directory.Delete(_directory, true); }
}
