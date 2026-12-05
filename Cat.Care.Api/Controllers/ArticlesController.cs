
using Cat.Care.Api.DTOs.Articles;
using CatCare.Core.Enums;
using CatCare.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using CatCare.Core.Entities;
using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Cat.Care.Api.Validation;


namespace Cat.Care.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ArticlesController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public ArticlesController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetPublishedArticles(
        int page = 1,
        int pageSize = 10,
        string? category = null)
    {
        if (page < 1 || pageSize < 1 || pageSize > 50)
        {
            return BadRequest(new
            {
                message = "Invalid pagination parameters."
            });
        }

        var query = _context.Articles
            .AsNoTracking()
            .Where(article =>
                article.Status == ArticleStatus.Published &&
                article.PublishedRevisionId != null &&
                _context.ArticleRevisions.Any(revision =>
                    revision.RevisionId == article.PublishedRevisionId &&
                    revision.Status == ArticleRevisionStatus.Approved));

        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(article => article.Category.Slug == category);

        var totalCount = await query.CountAsync();

        var articles = await query
            .OrderByDescending(article => article.PublishedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(article => new ArticleListItemDto
            {
                ArticleId = article.ArticleId,

                Slug = article.Slug,

                PublishedAt = article.PublishedAt!.Value,

                CategoryName = article.Category.Name,
                ContributorName = article.ContributorName,

                Title = _context.ArticleRevisions
                    .Where(revision =>
                        revision.RevisionId == article.PublishedRevisionId)
                    .Select(revision => revision.Title)
                    .FirstOrDefault()!,

                Summary = _context.ArticleRevisions
                    .Where(revision =>
                        revision.RevisionId == article.PublishedRevisionId)
                    .Select(revision => revision.Summary)
                    .FirstOrDefault()!,

                FeaturedImageAlt = _context.ArticleRevisions
                    .Where(revision => revision.RevisionId == article.PublishedRevisionId)
                    .Select(revision => revision.FeaturedImageAlt)
                    .FirstOrDefault(),
                FeaturedImageCaption = _context.ArticleRevisions
                    .Where(revision => revision.RevisionId == article.PublishedRevisionId)
                    .Select(revision => revision.FeaturedImageCaption)
                    .FirstOrDefault(),
                FeaturedImageCredit = _context.ArticleRevisions
                    .Where(revision => revision.RevisionId == article.PublishedRevisionId)
                    .Select(revision => revision.FeaturedImageCredit)
                    .FirstOrDefault(),

                FeaturedImagePath = _context.ArticleRevisions
                    .Where(revision =>
                        revision.RevisionId == article.PublishedRevisionId)
                    .Select(revision => revision.FeaturedImagePath)
                    .FirstOrDefault()
            })
            .ToListAsync();

        return Ok(new
        {
            page,
            pageSize,
            totalCount,
            totalPages = (int)Math.Ceiling(
                totalCount / (double)pageSize),
            articles
        });
    }

    [HttpGet("categories")]
    public async Task<IActionResult> GetCategories()
    {
        var categories = await _context.ArticleCategories
            .AsNoTracking()
            .OrderBy(category => category.Slug == "nutrition-feeding" ? 0
                : category.Slug == "health-veterinary-care" ? 1
                : category.Slug == "behaviour-enrichment" ? 2
                : category.Slug == "adoption-rescue" ? 3
                : category.Slug == "grooming-daily-care" ? 4
                : category.Slug == "indian-climate-environment" ? 5 : 6)
            .Select(category => new
            {
                category.CategoryId,
                category.Name,
                category.Slug,
                category.Description
            })
            .ToListAsync();

        return Ok(categories);
    }


    [Authorize(Roles = "Administrator")]
    [HttpPost]
    public async Task<IActionResult> CreateArticle(
        CreateArticleRequest request)
    {
        if (!ArticleContentValidator.TryValidate(request.ContentJson, request.ContentMarkdown, out var contentError))
            return BadRequest(new { message = contentError });
        if (request.FeaturedImagePath is not null && !ImagePathValidator.IsAllowed(request.FeaturedImagePath))
            return BadRequest(new { message = "Featured images must use an http, https, or uploaded /images/articles/ path." });
        // 1. Get the authenticated user's ID.
        var authorId = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        if (string.IsNullOrEmpty(authorId))
        {
            return Unauthorized();
        }

        // 2. Check whether the selected category exists.
        var categoryExists = await _context.ArticleCategories
            .AnyAsync(c => c.CategoryId == request.CategoryId);

        if (!categoryExists)
        {
            return BadRequest(new
            {
                message = "The selected category does not exist."
            });
        }

        await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

        // 3. Generate a URL-friendly slug.
        var baseSlug = GenerateSlug(request.Title);
        if (string.IsNullOrWhiteSpace(baseSlug))
        {
            baseSlug = "article";
        }
        var slug = baseSlug;
        var counter = 1;

        while (await _context.Articles.AnyAsync(a => a.Slug == slug))
        {
            slug = $"{baseSlug}-{counter}";
            counter++;
        }

        try
        {
            // 5. Create the Article record.
            var article = new Article
            {
                CategoryId = request.CategoryId,
                AuthorId = authorId,
                Slug = slug,
                ContributorName = request.ContributorName.Trim(),
                ContributorBackground = request.ContributorBackground?.Trim(),
                ContributorEmail = request.ContributorEmail?.Trim(),
                ContributorBio = request.ContributorBio?.Trim(),
                Status = ArticleStatus.Draft,
                CreatedAt = DateTime.UtcNow
            };

            _context.Articles.Add(article);

            // Save to generate ArticleId.
            await _context.SaveChangesAsync();

            // 6. Create the first revision.
            var revision = new ArticleRevision
            {
                ArticleId = article.ArticleId,
                RevisionNumber = 1,
                Title = request.Title.Trim(),
                Summary = request.Summary.Trim(),
                ContentMarkdown = request.ContentMarkdown ?? string.Empty,
                ContentJson = request.ContentJson,
                FeaturedImagePath = request.FeaturedImagePath,
                FeaturedImageAlt = request.FeaturedImageAlt,
                FeaturedImageCaption = request.FeaturedImageCaption,
                FeaturedImageCredit = request.FeaturedImageCredit,
                Status = ArticleRevisionStatus.Draft,
                CreatedAt = DateTime.UtcNow
            };

            _context.ArticleRevisions.Add(revision);
            AddReferences(revision, request.References);

            await _context.SaveChangesAsync();

            // 7. Commit both records.
            await transaction.CommitAsync();

            // 8. Return the created article information.
            return StatusCode(201, new
            {
                message = "Article draft created successfully.",
                articleId = article.ArticleId,
                revisionId = revision.RevisionId,
                title = revision.Title,
                slug = article.Slug,
                status = article.Status.ToString(),
                revisionStatus = revision.Status.ToString()
            });
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    // Converts an article title into a URL-friendly slug.
    private static string GenerateSlug(string title)
    {
        var slug = title.ToLowerInvariant().Trim();

        slug = Regex.Replace(slug, @"[^a-z0-9]+", "-");

        return slug.Trim('-');
    }


    [Authorize(Roles = "Administrator")]
    [HttpGet("mine")]
    public async Task<IActionResult> GetMyArticles(
        int page = 1,
        int pageSize = 10)
    {
        // Validate pagination.
        if (page < 1 || pageSize < 1 || pageSize > 50)
        {
            return BadRequest(new
            {
                message = "Invalid pagination parameters."
            });
        }

        // Submission intake is administrator-only; list all managed articles.
        var query = _context.Articles
            .AsNoTracking();

        var totalCount = await query.CountAsync();

        // Retrieve articles and their latest revisions.
        var articles = await query
            .OrderByDescending(article => article.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(article => new
            {
                article.ArticleId,
                article.Slug,
                article.Category.Name,
                article.Status,
                article.CreatedAt,
                article.PublishedAt,
                article.ContributorName,
                article.ContributorEmail,

                LatestRevision = article.Revisions
                    .OrderByDescending(revision => revision.RevisionNumber)
                    .Select(revision => new
                    {
                        revision.Title,
                        revision.Summary,
                        revision.Status,
                        revision.RevisionNumber
                    })
                    .FirstOrDefault()
            })
            .ToListAsync();

        // Convert the results into DTOs.
        var results = articles.Select(article =>
            new MyArticleListItemDto
            {
                ArticleId = article.ArticleId,
                Slug = article.Slug,
                CategoryName = article.Name,
                ArticleStatus = article.Status.ToString(),
                CreatedAt = article.CreatedAt,
                PublishedAt = article.PublishedAt,

                Title = article.LatestRevision?.Title ?? "",
                Summary = article.LatestRevision?.Summary ?? "",

                RevisionStatus = article.LatestRevision?.Status.ToString(),

                RevisionNumber = article.LatestRevision?.RevisionNumber,
                ContributorName = article.ContributorName,
                ContributorEmail = article.ContributorEmail
            })
            .ToList();

        return Ok(new
        {
            page,
            pageSize,
            totalCount,
            totalPages = (int)Math.Ceiling(
                totalCount / (double)pageSize),
            articles = results
        });
    }

    [Authorize(Roles = "Administrator")]
    [HttpPost("{id:int}/submit")]
    public async Task<IActionResult> SubmitArticle(int id)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        // Find the managed submission, regardless of the administrator who entered it.
        var article = await _context.Articles
            .Include(a => a.Revisions)
            .FirstOrDefaultAsync(a => a.ArticleId == id);

        if (article == null)
        {
            return NotFound(new
            {
                message = "Article not found."
            });
        }

        // 3. Find the latest revision.
        var latestRevision = article.Revisions
            .OrderByDescending(r => r.RevisionNumber)
            .FirstOrDefault();

        if (latestRevision == null)
        {
            return BadRequest(new
            {
                message = "The article does not have a revision."
            });
        }

        // 4. Only Draft and ChangesRequested revisions
        // can be submitted again.
        if (latestRevision.Status != ArticleRevisionStatus.Draft &&
            latestRevision.Status != ArticleRevisionStatus.ChangesRequested)
        {
            return BadRequest(new
            {
                message = "This revision cannot be submitted for review."
            });
        }

        // 5. Change the revision status.
        latestRevision.Status = ArticleRevisionStatus.PendingReview;
        latestRevision.SubmittedAt = DateTime.UtcNow;
        latestRevision.ReviewedAt = null;

        // 6. Save changes.
        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        return Ok(new
        {
            message = "Article submitted for review successfully.",
            articleId = article.ArticleId,
            revisionId = latestRevision.RevisionId,
            title = latestRevision.Title,
            revisionStatus = latestRevision.Status.ToString(),
            submittedAt = latestRevision.SubmittedAt
        });
    }


    [HttpGet("{slug}")]
    public async Task<IActionResult> GetArticleBySlug(string slug)
    {
        var article = await _context.Articles
            .AsNoTracking()
            .Where(a =>
                a.Slug == slug &&
                a.Status == ArticleStatus.Published &&
                a.PublishedRevisionId != null &&
                a.PublishedAt != null &&
                _context.ArticleRevisions.Any(revision =>
                    revision.RevisionId == a.PublishedRevisionId &&
                    revision.Status == ArticleRevisionStatus.Approved))
            .Select(a => new ArticleDetailDto
            {
                ArticleId = a.ArticleId,
                Slug = a.Slug,
                CategoryName = a.Category.Name,
                PublishedAt = a.PublishedAt!.Value,

                Title = _context.ArticleRevisions
                    .Where(r => r.RevisionId == a.PublishedRevisionId)
                    .Select(r => r.Title)
                    .FirstOrDefault()!,

                Summary = _context.ArticleRevisions
                    .Where(r => r.RevisionId == a.PublishedRevisionId)
                    .Select(r => r.Summary)
                    .FirstOrDefault()!,

                ContentMarkdown = _context.ArticleRevisions
                    .Where(r => r.RevisionId == a.PublishedRevisionId)
                    .Select(r => r.ContentMarkdown)
                    .FirstOrDefault()!,

                ContentJson = _context.ArticleRevisions
                    .Where(r => r.RevisionId == a.PublishedRevisionId)
                    .Select(r => r.ContentJson)
                    .FirstOrDefault(),

                FeaturedImagePath = _context.ArticleRevisions
                    .Where(r => r.RevisionId == a.PublishedRevisionId)
                    .Select(r => r.FeaturedImagePath)
                    .FirstOrDefault(),
                FeaturedImageAlt = _context.ArticleRevisions.Where(r => r.RevisionId == a.PublishedRevisionId).Select(r => r.FeaturedImageAlt).FirstOrDefault(),
                FeaturedImageCaption = _context.ArticleRevisions.Where(r => r.RevisionId == a.PublishedRevisionId).Select(r => r.FeaturedImageCaption).FirstOrDefault(),
                FeaturedImageCredit = _context.ArticleRevisions.Where(r => r.RevisionId == a.PublishedRevisionId).Select(r => r.FeaturedImageCredit).FirstOrDefault(),

                ContributorName = a.ContributorName,
                ContributorBackground = a.ContributorBackground,
                ContributorBio = a.ContributorBio,

                References = _context.ArticleReferences
                    .Where(reference => reference.RevisionId == a.PublishedRevisionId)
                    .OrderBy(reference => reference.ReferenceId)
                    .Select(reference => new ArticleReferenceDto
                    {
                        Title = reference.Title,
                        SourceName = reference.SourceName,
                        SourceUrl = reference.SourceUrl
                    }).ToList(),

                RevisionNumber = _context.ArticleRevisions
                    .Where(r => r.RevisionId == a.PublishedRevisionId)
                    .Select(r => r.RevisionNumber)
                    .FirstOrDefault(),

                AuthorName = a.ContributorName ?? "MewsPaper"
            })
            .FirstOrDefaultAsync();

        if (article == null)
        {
            return NotFound(new
            {
                message = "Article not found."
            });
        }

        return Ok(article);
    }


    [Authorize(Roles = "Administrator")]
    [HttpPost("{id:int}/revisions")]
    public async Task<IActionResult> CreateRevision(int id)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        var article = await _context.Articles
            .Include(a => a.Revisions).ThenInclude(r => r.References)
            .FirstOrDefaultAsync(a => a.ArticleId == id);

        if (article == null)
        {
            return NotFound(new
            {
                message = "Article not found."
            });
        }

        var latestRevision = article.Revisions
            .OrderByDescending(revision => revision.RevisionNumber)
            .FirstOrDefault();
        var isRejectedUnpublishedDraft = article.Status == ArticleStatus.Draft &&
            latestRevision?.Status == ArticleRevisionStatus.Rejected;

        if (article.Status != ArticleStatus.Published && !isRejectedUnpublishedDraft)
        {
            return BadRequest(new
            {
                message = "A new revision can only be created for a published article or a rejected draft."
            });
        }

        var existingDraft = article.Revisions
            .Any(r =>
                r.Status == ArticleRevisionStatus.Draft ||
                r.Status == ArticleRevisionStatus.PendingReview ||
                r.Status == ArticleRevisionStatus.ChangesRequested);

        if (existingDraft)
        {
            return Conflict(new
            {
                message = "An editable or pending revision already exists."
            });
        }

        var sourceRevision = article.PublishedRevisionId is int publishedRevisionId
            ? article.Revisions.First(r => r.RevisionId == publishedRevisionId)
            : article.Revisions.OrderByDescending(r => r.RevisionNumber).First();

        var newRevision = new ArticleRevision
        {
            ArticleId = article.ArticleId,
            RevisionNumber = article.Revisions.Max(r => r.RevisionNumber) + 1,
            Title = sourceRevision.Title,
            Summary = sourceRevision.Summary,
            ContentMarkdown = sourceRevision.ContentMarkdown,
            ContentJson = sourceRevision.ContentJson,
            FeaturedImagePath = sourceRevision.FeaturedImagePath,
            FeaturedImageAlt = sourceRevision.FeaturedImageAlt,
            FeaturedImageCaption = sourceRevision.FeaturedImageCaption,
            FeaturedImageCredit = sourceRevision.FeaturedImageCredit,
            Status = ArticleRevisionStatus.Draft,
            CreatedAt = DateTime.UtcNow
        };

        _context.ArticleRevisions.Add(newRevision);
        _context.ArticleReferences.AddRange(sourceRevision.References.Select(reference => new ArticleReference
        {
            Revision = newRevision,
            Title = reference.Title,
            SourceName = reference.SourceName,
            SourceUrl = reference.SourceUrl
        }));

        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        return CreatedAtAction(
            nameof(GetArticleBySlug),
            new { slug = article.Slug },
            new
            {
                message = "New revision created successfully.",
                newRevision.RevisionId,
                newRevision.ArticleId,
                newRevision.RevisionNumber,
                newRevision.Status
            });
    }


    [Authorize(Roles = "Administrator")]
    [HttpPut("{articleId:int}/revisions/{revisionId:int}")]
    public async Task<IActionResult> UpdateRevision(
        int articleId,
        int revisionId,
        UpdateArticleRevisionRequest request)
    {
        if (!ArticleContentValidator.TryValidate(request.ContentJson, request.ContentMarkdown, out var contentError))
            return BadRequest(new { message = contentError });
        if (request.FeaturedImagePath is not null && !ImagePathValidator.IsAllowed(request.FeaturedImagePath))
            return BadRequest(new { message = "Featured images must use an http, https, or uploaded /images/articles/ path." });
        await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        var revision = await _context.ArticleRevisions
            .Include(r => r.Article)
            .Include(r => r.References)
            .FirstOrDefaultAsync(r =>
                r.RevisionId == revisionId &&
                r.ArticleId == articleId);

        if (revision == null)
        {
            return NotFound(new
            {
                message = "Article revision not found."
            });
        }

        if (revision.Status != ArticleRevisionStatus.Draft &&
            revision.Status != ArticleRevisionStatus.ChangesRequested)
        {
            return BadRequest(new
            {
                message = "Only draft revisions or revisions requiring changes can be edited."
            });
        }

        revision.Title = request.Title;
        revision.Summary = request.Summary;
        if (request.ContentJson is not null)
            revision.ContentJson = request.ContentJson;
        else
        {
            revision.ContentMarkdown = request.ContentMarkdown ?? string.Empty;
            revision.ContentJson = null;
        }
        revision.FeaturedImagePath = request.FeaturedImagePath;
        revision.FeaturedImageAlt = request.FeaturedImageAlt;
        revision.FeaturedImageCaption = request.FeaturedImageCaption;
        revision.FeaturedImageCredit = request.FeaturedImageCredit;
        if (!string.IsNullOrWhiteSpace(request.ContributorName))
            revision.Article.ContributorName = request.ContributorName.Trim();
        if (request.ContributorBackground is not null)
            revision.Article.ContributorBackground = string.IsNullOrWhiteSpace(request.ContributorBackground) ? null : request.ContributorBackground.Trim();
        if (request.ContributorEmail is not null)
            revision.Article.ContributorEmail = string.IsNullOrWhiteSpace(request.ContributorEmail) ? null : request.ContributorEmail.Trim();
        if (request.ContributorBio is not null)
            revision.Article.ContributorBio = string.IsNullOrWhiteSpace(request.ContributorBio) ? null : request.ContributorBio.Trim();

        if (request.References is not null)
        {
            _context.ArticleReferences.RemoveRange(revision.References);
            AddReferences(revision, request.References);
        }

        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        return Ok(new
        {
            message = "Article revision updated successfully.",
            revision.RevisionId,
            revision.ArticleId,
            revision.RevisionNumber,
            revision.Status
        });
    }

    [Authorize(Roles = "Administrator")]
    [HttpGet("{articleId:int}/revisions/{revisionId:int}")]
    public async Task<IActionResult> GetRevision(
        int articleId,
        int revisionId)
    {
        var revision = await _context.ArticleRevisions
            .AsNoTracking()
            .Where(r =>
                r.RevisionId == revisionId &&
                r.ArticleId == articleId)
            .Select(r => new ArticleRevisionDetailDto
            {
                RevisionId = r.RevisionId,
                ArticleId = r.ArticleId,
                RevisionNumber = r.RevisionNumber,
                Title = r.Title,
                Summary = r.Summary,
                ContentMarkdown = r.ContentMarkdown,
                ContentJson = r.ContentJson,
                FeaturedImagePath = r.FeaturedImagePath,
                FeaturedImageAlt = r.FeaturedImageAlt,
                FeaturedImageCaption = r.FeaturedImageCaption,
                FeaturedImageCredit = r.FeaturedImageCredit,
                Status = r.Status.ToString(),
                CreatedAt = r.CreatedAt,
                ContributorName = r.Article.ContributorName,
                ContributorBackground = r.Article.ContributorBackground,
                ContributorEmail = r.Article.ContributorEmail,
                ContributorBio = r.Article.ContributorBio,
                References = r.References.Select(reference => new ArticleReferenceDto
                {
                    Title = reference.Title,
                    SourceName = reference.SourceName,
                    SourceUrl = reference.SourceUrl
                }).ToList()
            })
            .FirstOrDefaultAsync();

        if (revision == null)
        {
            return NotFound(new
            {
                message = "Article revision not found."
            });
        }

        return Ok(revision);
    }

    [Authorize(Roles = "Administrator")]
    [HttpGet("{articleId:int}/revisions/{revisionId:int}/reviews")]
    public async Task<IActionResult> GetRevisionReviews(
        int articleId,
        int revisionId)
    {
        var revisionExists = await _context.ArticleRevisions
            .AnyAsync(r =>
                r.RevisionId == revisionId &&
                r.ArticleId == articleId);

        if (!revisionExists)
        {
            return NotFound(new
            {
                message = "Article revision not found."
            });
        }

        var reviews = await _context.ArticleReviews
            .AsNoTracking()
            .Where(r => r.RevisionId == revisionId)
            .OrderByDescending(r => r.ReviewedAt)
            .Select(r => new ArticleReviewDto
            {
                ReviewId = r.ReviewId,
                RevisionId = r.RevisionId,
                ReviewerName = _context.Users
                    .Where(u => u.Id == r.ReviewerId)
                    .Select(u => u.DisplayName)
                    .FirstOrDefault() ?? "Unknown reviewer",
                Decision = r.Decision.ToString(),
                Comments = r.Comments,
                ReviewedAt = r.ReviewedAt
            })
            .ToListAsync();

        return Ok(new
        {
            revisionId,
            totalReviews = reviews.Count,
            reviews
        });
    }


    [Authorize(Roles = "Administrator")]
    [HttpGet("{articleId:int}/revisions")]
    public async Task<IActionResult> GetRevisionHistory(int articleId)
    {
        var articleExists = await _context.Articles
            .AnyAsync(a => a.ArticleId == articleId);

        if (!articleExists)
        {
            return NotFound(new
            {
                message = "Article not found."
            });
        }

        var revisions = await _context.ArticleRevisions
            .AsNoTracking()
            .Where(r => r.ArticleId == articleId)
            .OrderByDescending(r => r.RevisionNumber)
            .Select(r => new ArticleRevisionHistoryDto
            {
                RevisionId = r.RevisionId,
                RevisionNumber = r.RevisionNumber,
                Title = r.Title,
                Status = r.Status.ToString(),

                IsPublished =
                    r.RevisionId == r.Article.PublishedRevisionId,

                CreatedAt = r.CreatedAt,
                SubmittedAt = r.SubmittedAt,
                ReviewedAt = r.ReviewedAt
            })
            .ToListAsync();

        return Ok(new
        {
            articleId,
            totalRevisions = revisions.Count,
            revisions
        });
    }

    private void AddReferences(ArticleRevision revision, IEnumerable<ArticleReferenceRequest> references)
    {
        _context.ArticleReferences.AddRange(references.Select(reference => new ArticleReference
        {
            Revision = revision,
            Title = reference.Title.Trim(),
            SourceName = reference.SourceName?.Trim(),
            SourceUrl = reference.SourceUrl.Trim()
        }));
    }


}
