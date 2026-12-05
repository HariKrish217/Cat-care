using System.Security.Claims;
using System.Text.Encodings.Web;
using Cat.Care.Api.Controllers;
using CatCare.Infrastructure.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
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

public sealed class PublishingAuthorizationTests
{
    [Fact]
    public async Task Anonymous_request_is_unauthorized_and_does_not_export()
    {
        using var app = await CreateApp();
        var response = await app.CreateClient().PostAsync("/api/admin/publishing/export", null);
        Assert.Equal(System.Net.HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(File.Exists(Path.Combine(app.Services.GetRequiredService<IConfiguration>()["StaticPublishing:OutputDirectory"]!, "articles", "index.json")));
    }

    [Fact]
    public async Task Author_request_is_forbidden_and_does_not_export()
    {
        using var app = await CreateApp();
        var client = app.CreateClient(); client.DefaultRequestHeaders.Add("X-Test-Role", "Author");
        var response = await client.PostAsync("/api/admin/publishing/export", null);
        Assert.Equal(System.Net.HttpStatusCode.Forbidden, response.StatusCode);
        Assert.False(File.Exists(Path.Combine(app.Services.GetRequiredService<IConfiguration>()["StaticPublishing:OutputDirectory"]!, "articles", "index.json")));
    }

    [Fact]
    public async Task Administrator_request_succeeds_and_writes_export()
    {
        using var app = await CreateApp();
        var client = app.CreateClient(); client.DefaultRequestHeaders.Add("X-Test-Role", "Administrator");
        var response = await client.PostAsync("/api/admin/publishing/export", null);
        Assert.Equal(System.Net.HttpStatusCode.OK, response.StatusCode);
        Assert.True(File.Exists(Path.Combine(app.Services.GetRequiredService<IConfiguration>()["StaticPublishing:OutputDirectory"]!, "articles", "index.json")));
    }

    private static async Task<TestServer> CreateApp()
    {
        var dir = Path.Combine(Path.GetTempPath(), $"mewspaper-auth-{Guid.NewGuid():N}");
        Directory.CreateDirectory(dir);
        var builder = new WebHostBuilder().ConfigureAppConfiguration(config => config.AddInMemoryCollection(new Dictionary<string, string?>
            { ["StaticPublishing:OutputDirectory"] = dir, ["StaticPublishing:SiteUrl"] = "https://test.invalid" }))
            .ConfigureServices(services =>
            {
                services.AddRouting();
                services.AddDbContext<ApplicationDbContext>(options => options.UseSqlite($"Data Source={Path.Combine(dir, "test.db")}"));
                services.AddAuthentication("Test").AddScheme<AuthenticationSchemeOptions, HeaderAuthHandler>("Test", _ => { });
                services.AddAuthorization();
                services.AddControllers().AddApplicationPart(typeof(StaticPublishingController).Assembly);
            })
            .Configure(app => { app.UseRouting(); app.UseAuthentication(); app.UseAuthorization(); app.UseEndpoints(endpoints => endpoints.MapControllers()); });
        var server = new TestServer(builder);
        var db = server.Services.GetRequiredService<ApplicationDbContext>();
        await db.Database.EnsureCreatedAsync();
        // Keep export state test-local; each instance has its own directory.
        return server;
    }

    private sealed class HeaderAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
        : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
    {
        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            var role = Request.Headers["X-Test-Role"].ToString();
            if (string.IsNullOrEmpty(role)) return Task.FromResult(AuthenticateResult.NoResult());
            var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "test-user"), new Claim(ClaimTypes.Role, role)], "Test");
            return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), "Test")));
        }
    }
}
