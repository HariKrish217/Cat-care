using System.Net;
using System.Net.Http.Json;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Cat.Care.Api.Controllers;
using Cat.Care.Api.Validation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Xunit;

namespace CatCare.Tests;

public sealed class AdminImageUploadTests
{
    private static readonly byte[] TinyPng = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=");

    [Fact]
    public async Task Upload_requires_administrator_and_stores_png_with_generated_name()
    {
        var directory = Path.Combine(Path.GetTempPath(), $"catcare-image-upload-{Guid.NewGuid():N}");
        Directory.CreateDirectory(directory);
        var uploadDirectory = Path.Combine(directory, "designated-images");
        using var app = CreateApp(directory, uploadDirectory, TinyPng.Length + 10);
        try
        {
            using var anonymous = app.CreateClient();
            using var anonymousResult = await anonymous.PostAsync("/api/admin/images/upload", CreateUpload(TinyPng, "cat.png"));
            Assert.Equal(HttpStatusCode.Unauthorized, anonymousResult.StatusCode);

            using var author = app.CreateClient();
            author.DefaultRequestHeaders.Add("X-Test-Role", "Author");
            using var authorResult = await author.PostAsync("/api/admin/images/upload", CreateUpload(TinyPng, "cat.png"));
            Assert.Equal(HttpStatusCode.Forbidden, authorResult.StatusCode);
            Assert.False(Directory.Exists(uploadDirectory));

            using var admin = app.CreateClient();
            admin.DefaultRequestHeaders.Add("X-Test-Role", "Administrator");
            using var response = await admin.PostAsync("/api/admin/images/upload", CreateUpload(TinyPng, "..\\..\\unsafe.png"));
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var result = await response.Content.ReadFromJsonAsync<UploadResult>();
            Assert.NotNull(result);
            Assert.StartsWith("/images/articles/", result!.ImagePath);
            Assert.EndsWith(".png", result.ImagePath);
            Assert.DoesNotContain("unsafe", result.ImagePath);
            Assert.Equal("image/png", result.ContentType);
            Assert.True(File.Exists(Path.Combine(uploadDirectory, Path.GetFileName(result.ImagePath))));
            Assert.Equal(TinyPng, await File.ReadAllBytesAsync(Path.Combine(uploadDirectory, Path.GetFileName(result.ImagePath))));
        }
        finally { Directory.Delete(directory, true); }
    }

    [Fact]
    public async Task Upload_accepts_the_supplied_cat_photo_as_a_real_jpeg()
    {
        await using var fixture = typeof(AdminImageUploadTests).Assembly.GetManifestResourceStream("CatCare.Tests.cat-upload-sample.jpg");
        Assert.NotNull(fixture);
        using var imageBytes = new MemoryStream();
        await fixture!.CopyToAsync(imageBytes);
        var expectedBytes = imageBytes.ToArray();

        var directory = Path.Combine(Path.GetTempPath(), $"catcare-real-jpeg-{Guid.NewGuid():N}");
        Directory.CreateDirectory(directory);
        var uploadDirectory = Path.Combine(directory, "images");
        using var app = CreateApp(directory, uploadDirectory, 5 * 1024 * 1024);
        try
        {
            using var admin = app.CreateClient();
            admin.DefaultRequestHeaders.Add("X-Test-Role", "Administrator");
            using var response = await admin.PostAsync("/api/admin/images/upload", CreateUpload(expectedBytes, "provided-cat-photo.JPG"));

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var result = await response.Content.ReadFromJsonAsync<UploadResult>();
            Assert.NotNull(result);
            Assert.StartsWith("/images/articles/", result!.ImagePath);
            Assert.EndsWith(".jpg", result.ImagePath);
            Assert.Equal("image/jpeg", result.ContentType);
            var savedPath = Path.Combine(uploadDirectory, Path.GetFileName(result.ImagePath));
            Assert.True(File.Exists(savedPath));
            Assert.Equal(expectedBytes, await File.ReadAllBytesAsync(savedPath));
        }
        finally { Directory.Delete(directory, true); }
    }

    [Fact]
    public async Task Upload_rejects_unsupported_mismatched_and_oversized_files()
    {
        var directory = Path.Combine(Path.GetTempPath(), $"catcare-image-validation-{Guid.NewGuid():N}");
        Directory.CreateDirectory(directory);
        using var app = CreateApp(directory, Path.Combine(directory, "uploads"), TinyPng.Length - 1);
        try
        {
            using var admin = app.CreateClient();
            admin.DefaultRequestHeaders.Add("X-Test-Role", "Administrator");
            using var svg = await admin.PostAsync("/api/admin/images/upload", CreateUpload(System.Text.Encoding.UTF8.GetBytes("<svg/>"), "cat.svg"));
            Assert.Equal(HttpStatusCode.BadRequest, svg.StatusCode);
            using var mismatch = await admin.PostAsync("/api/admin/images/upload", CreateUpload(TinyPng, "cat.jpg"));
            Assert.Equal(HttpStatusCode.BadRequest, mismatch.StatusCode);
            using var oversized = await admin.PostAsync("/api/admin/images/upload", CreateUpload(TinyPng, "cat.png"));
            Assert.Equal(HttpStatusCode.BadRequest, oversized.StatusCode);
            Assert.False(Directory.Exists(Path.Combine(directory, "uploads")));
        }
        finally { Directory.Delete(directory, true); }
    }

    [Theory]
    [InlineData("https://images.example/cat.webp", true)]
    [InlineData("http://images.example/cat.jpg", true)]
    [InlineData("/images/articles/uploaded.png", true)]
    [InlineData("javascript:alert(1)", false)]
    [InlineData("file:///C:/secret.png", false)]
    [InlineData("/images/articles/../secret.png", false)]
    public void Image_sources_only_allow_http_https_or_safe_local_upload_paths(string source, bool expected)
    {
        Assert.Equal(expected, ImagePathValidator.IsAllowed(source));
    }

    [Fact]
    public void Rich_text_validation_accepts_safe_image_nodes_and_rejects_unsafe_sources()
    {
        const string body = """{"type":"doc","content":[{"type":"image","attrs":{"src":"/images/articles/cat.png","alt":"Cat","caption":"Caption","credit":"Source"}},{"type":"paragraph","content":[{"type":"text","text":"This article has enough readable text."}]}]}""";
        const string unsafeBody = """{"type":"doc","content":[{"type":"image","attrs":{"src":"javascript:alert(1)"}},{"type":"paragraph","content":[{"type":"text","text":"This article has enough readable text."}]}]}""";
        Assert.True(ArticleContentValidator.TryValidate(body, null, out _));
        Assert.False(ArticleContentValidator.TryValidate(unsafeBody, null, out _));
    }

    private static MultipartFormDataContent CreateUpload(byte[] bytes, string fileName)
    {
        var content = new MultipartFormDataContent();
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        content.Add(file, "file", fileName);
        return content;
    }

    private static TestServer CreateApp(string contentRoot, string uploadDirectory, int maxUploadBytes)
    {
        var builder = new WebHostBuilder()
            .UseContentRoot(contentRoot)
            .ConfigureAppConfiguration(config => config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ArticleImages:StorageDirectory"] = uploadDirectory,
                ["ArticleImages:MaxUploadBytes"] = maxUploadBytes.ToString()
            }))
            .ConfigureServices(services =>
            {
                services.AddRouting();
                services.AddAuthentication("Test").AddScheme<AuthenticationSchemeOptions, HeaderAuthHandler>("Test", _ => { });
                services.AddAuthorization();
                services.AddControllers().AddApplicationPart(typeof(AdminImagesController).Assembly);
            })
            .Configure(app => { app.UseRouting(); app.UseAuthentication(); app.UseAuthorization(); app.UseEndpoints(endpoints => endpoints.MapControllers()); });
        return new TestServer(builder);
    }

    private sealed record UploadResult(string ImagePath, string ContentType, long SizeBytes);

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
