using System.Text.Json;
using CatCare.Core.Enums;
using CatCare.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace Cat.Care.Api.Controllers;

[ApiController]
[Route("api/admin/publishing")]
[Authorize(Roles = "Administrator")]
public sealed class StaticPublishingController(ApplicationDbContext db, IConfiguration configuration) : ControllerBase
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    [HttpPost("export")]
    public async Task<IActionResult> Export(CancellationToken cancellationToken)
    {
        var published = await db.Articles.AsNoTracking()
            .Where(a => a.Status == ArticleStatus.Published && a.PublishedRevisionId != null && a.PublishedAt != null)
            .OrderByDescending(a => a.PublishedAt).ThenBy(a => a.Slug)
            .Select(a => new { Article = a, Revision = db.ArticleRevisions.FirstOrDefault(r => r.RevisionId == a.PublishedRevisionId) })
            .Where(x => x.Revision != null && x.Revision.Status == ArticleRevisionStatus.Approved)
            .Select(x => new
            {
                x.Article.Slug,
                x.Article.ContributorName,
                x.Article.ContributorBackground,
                x.Article.ContributorBio,
                x.Revision!.RevisionId,
                x.Revision.Title,
                Excerpt = x.Revision.Summary,
                x.Revision.ContentMarkdown,
                x.Revision.ContentJson,
                FeaturedImage = x.Revision.FeaturedImagePath,
                FeaturedImageAlt = x.Revision.FeaturedImageAlt,
                FeaturedImageCaption = x.Revision.FeaturedImageCaption,
                FeaturedImageCredit = x.Revision.FeaturedImageCredit,
                Category = x.Article.Category.Name,
                CategorySlug = x.Article.Category.Slug,
                PublishedAt = x.Article.PublishedAt!.Value
            })
            .ToListAsync(cancellationToken);

        var publishedRevisionIds = published.Select(article => article.RevisionId).ToArray();
        var references = publishedRevisionIds.Length == 0
            ? []
            : await db.ArticleReferences.AsNoTracking()
                .Where(reference => publishedRevisionIds.Contains(reference.RevisionId))
                .OrderBy(reference => reference.ReferenceId)
                .Select(reference => new { reference.RevisionId, reference.Title, reference.SourceName, reference.SourceUrl })
                .ToListAsync(cancellationToken);
        var referencesByRevision = references.GroupBy(reference => reference.RevisionId)
            .ToDictionary(group => group.Key, group => group.Select(reference =>
                new StaticReference(reference.Title, reference.SourceName, reference.SourceUrl)).ToList());
        var articles = published.Select(article => new StaticArticle(
            article.Slug, article.Title, article.Excerpt, article.ContentMarkdown, article.ContentJson,
            article.FeaturedImage, article.FeaturedImageAlt, article.FeaturedImageCaption, article.FeaturedImageCredit,
            article.Category, article.CategorySlug, article.PublishedAt,
            article.ContributorName, article.ContributorBackground, article.ContributorBio,
            referencesByRevision.GetValueOrDefault(article.RevisionId, []))).ToList();

        var categories = await db.ArticleCategories.AsNoTracking().OrderBy(c => c.Slug)
            .Select(c => new StaticCategory(c.Name, c.Slug, c.Description,
                db.Articles.Count(a => a.CategoryId == c.CategoryId && a.Status == ArticleStatus.Published && a.PublishedRevisionId != null && a.PublishedAt != null &&
                    db.ArticleRevisions.Any(revision => revision.RevisionId == a.PublishedRevisionId && revision.Status == ArticleRevisionStatus.Approved))))
            .ToListAsync(cancellationToken);
        if (articles.Any(a => string.IsNullOrWhiteSpace(a.Slug) || !Regex.IsMatch(a.Slug, "^[a-z0-9]+(?:-[a-z0-9]+)*$") || string.IsNullOrWhiteSpace(a.Title)) ||
            articles.Select(a => a.Slug).Distinct(StringComparer.OrdinalIgnoreCase).Count() != articles.Count)
            return Problem("Export validation failed: article slugs and titles must be present and slugs unique.", statusCode: 422);

        var configuredPath = configuration["StaticPublishing:OutputDirectory"];
        if (string.IsNullOrWhiteSpace(configuredPath))
            return Problem("Configure StaticPublishing:OutputDirectory to the frontend public/content directory.", statusCode: 500);
        var root = Path.GetFullPath(configuredPath);
        var articleDir = Path.Combine(root, "articles");
        var rootFull = Path.GetFullPath(root.TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar);
        if (!Path.GetFullPath(articleDir).StartsWith(rootFull, StringComparison.OrdinalIgnoreCase))
            return Problem("Export validation failed: output path is outside the configured directory.", statusCode: 422);
        Directory.CreateDirectory(articleDir);
        var keep = articles.Select(a => $"{a.Slug}.json").ToHashSet(StringComparer.OrdinalIgnoreCase);
        var staging = Path.Combine(root, $".mewspaper-export-{Guid.NewGuid():N}");
        try
        {
            var stagedArticles = Path.Combine(staging, "articles");
            Directory.CreateDirectory(stagedArticles);
            foreach (var article in articles)
                await System.IO.File.WriteAllTextAsync(Path.Combine(stagedArticles, $"{article.Slug}.json"), JsonSerializer.Serialize(article, JsonOptions), cancellationToken);
            await System.IO.File.WriteAllTextAsync(Path.Combine(stagedArticles, "index.json"), JsonSerializer.Serialize(articles, JsonOptions), cancellationToken);
            await System.IO.File.WriteAllTextAsync(Path.Combine(staging, "categories.json"), JsonSerializer.Serialize(categories, JsonOptions), cancellationToken);
            var siteUrl = (configuration["StaticPublishing:SiteUrl"] ?? "").TrimEnd('/');
            var sitemapUrls = articles.Select(a => $"{siteUrl}/articles/{a.Slug}").Where(url => url.StartsWith("http", StringComparison.OrdinalIgnoreCase));
            var sitemap = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">" + string.Concat(sitemapUrls.Select(url => $"\n  <url><loc>{System.Security.SecurityElement.Escape(url)}</loc></url>")) + "\n</urlset>\n";
            await System.IO.File.WriteAllTextAsync(Path.Combine(staging, "sitemap.xml"), sitemap, cancellationToken);
            await System.IO.File.WriteAllTextAsync(Path.Combine(staging, "robots.txt"), siteUrl.StartsWith("http", StringComparison.OrdinalIgnoreCase) ? $"User-agent: *\nAllow: /\nSitemap: {siteUrl}/sitemap.xml\n" : "User-agent: *\nAllow: /\n", cancellationToken);
            Directory.CreateDirectory(root);
            foreach (var stagedFile in Directory.EnumerateFiles(stagedArticles))
                System.IO.File.Move(stagedFile, Path.Combine(articleDir, Path.GetFileName(stagedFile)), true);
            foreach (var stagedFile in Directory.EnumerateFiles(staging))
                System.IO.File.Move(stagedFile, Path.Combine(root, Path.GetFileName(stagedFile)), true);
            foreach (var file in Directory.EnumerateFiles(articleDir, "*.json"))
                if (!keep.Contains(Path.GetFileName(file)) && !string.Equals(Path.GetFileName(file), "index.json", StringComparison.OrdinalIgnoreCase)) System.IO.File.Delete(file);
        }
        finally { if (Directory.Exists(staging)) Directory.Delete(staging, true); }
        return Ok(new { exportedArticles = articles.Count, categories = categories.Count, outputDirectory = root });
    }

    private sealed record StaticArticle(string Slug, string Title, string Excerpt, string ContentMarkdown, string? ContentJson,
        string? FeaturedImage, string? FeaturedImageAlt, string? FeaturedImageCaption, string? FeaturedImageCredit,
        string Category, string CategorySlug, DateTime PublishedAt, string? ContributorName,
        string? ContributorBackground, string? ContributorBio, List<StaticReference> References);
    private sealed record StaticReference(string Title, string? SourceName, string SourceUrl);
    private sealed record StaticCategory(string Name, string Slug, string? Description, int ArticleCount);
}
