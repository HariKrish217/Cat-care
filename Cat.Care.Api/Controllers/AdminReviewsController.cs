
using Cat.Care.Api.DTOs.Articles;
using CatCare.Core.Enums;
using CatCare.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using CatCare.Core.Entities;
using System.Security.Claims;

namespace Cat.Care.Api.Controllers;

[ApiController]
[Route("api/admin/reviews")]
[Authorize(Roles = "Administrator")]
public class AdminReviewsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public AdminReviewsController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet("pending")]
    public async Task<IActionResult> GetPendingReviews()
    {
        var pendingReviews = await _context.ArticleRevisions
            .AsNoTracking()
            .Where(revision =>
                revision.Status == ArticleRevisionStatus.PendingReview)
            .OrderBy(revision => revision.SubmittedAt)
            .Select(revision => new PendingReviewDto
            {
                RevisionId = revision.RevisionId,
                ArticleId = revision.ArticleId,
                Title = revision.Title,
                Summary = revision.Summary,
                Slug = revision.Article.Slug,
                CategoryName = revision.Article.Category.Name,

                AuthorName = _context.Users
                    .Where(user =>
                        user.Id == revision.Article.AuthorId)
                    .Select(user => user.DisplayName)
                    .FirstOrDefault() ?? "Unknown editor",
                ContributorName = revision.Article.ContributorName,

                SubmittedAt = revision.SubmittedAt,
                RevisionNumber = revision.RevisionNumber
            })
            .ToListAsync();

        return Ok(new
        {
            totalCount = pendingReviews.Count,
            reviews = pendingReviews
        });
    }

    [HttpGet("{revisionId:int}")]
    public async Task<IActionResult> GetReviewRevision(int revisionId)
    {
        var revision = await _context.ArticleRevisions
            .AsNoTracking()
            .Where(item => item.RevisionId == revisionId)
            .Select(item => new
            {
                item.RevisionId,
                item.ArticleId,
                item.RevisionNumber,
                item.Title,
                item.Summary,
                item.ContentMarkdown,
                item.ContentJson,
                item.FeaturedImagePath,
                Status = item.Status.ToString(),
                item.SubmittedAt,
                Slug = item.Article.Slug,
                CategoryName = item.Article.Category.Name,
                AuthorName = _context.Users
                    .Where(user => user.Id == item.Article.AuthorId)
                    .Select(user => user.DisplayName)
                    .FirstOrDefault() ?? "Unknown editor",
                ContributorName = item.Article.ContributorName,
                ContributorBackground = item.Article.ContributorBackground,
                ContributorEmail = item.Article.ContributorEmail,
                ContributorBio = item.Article.ContributorBio,
                References = item.References.Select(reference => new ArticleReferenceDto
                {
                    Title = reference.Title,
                    SourceName = reference.SourceName,
                    SourceUrl = reference.SourceUrl
                }).ToList()
            })
            .FirstOrDefaultAsync();

        return revision is null ? NotFound() : Ok(revision);
    }


    [HttpPost("{revisionId:int}/approve")]
    public async Task<IActionResult> ApproveRevision(
        int revisionId,
        ReviewArticleRequest request)
    {
        var reviewerId = User.FindFirstValue(
            System.Security.Claims.ClaimTypes.NameIdentifier);

        if (string.IsNullOrEmpty(reviewerId))
            return Unauthorized();

        await using var transaction =
            await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

        try
        {
            var revision = await _context.ArticleRevisions
                .Include(r => r.Article)
                .FirstOrDefaultAsync(r =>
                    r.RevisionId == revisionId);

            if (revision == null)
            {
                return NotFound(new
                {
                    message = "Revision not found."
                });
            }

            if (revision.Status != ArticleRevisionStatus.PendingReview)
            {
                return BadRequest(new
                {
                    message = "This revision is not awaiting review."
                });
            }

            var article = revision.Article;

            // Mark the revision as approved.
            revision.Status = ArticleRevisionStatus.Approved;
            revision.ReviewedAt = DateTime.UtcNow;

            // Point the article to the newly approved revision.
            article.PublishedRevisionId = revision.RevisionId;
            article.Status = ArticleStatus.Published;

            // Set publication date only on first publication.
            article.PublishedAt ??= DateTime.UtcNow;
            article.UpdatedAt = DateTime.UtcNow;

            // Record the administrator's decision.
            var review = new ArticleReview
            {
                RevisionId = revision.RevisionId,
                ReviewerId = reviewerId,
                Decision = ReviewDecision.Approved,
                Comments = request.Comments,
                ReviewedAt = DateTime.UtcNow
            };

            _context.ArticleReviews.Add(review);

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return Ok(new
            {
                message = "Article approved and published successfully.",
                articleId = article.ArticleId,
                revisionId = revision.RevisionId,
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


    [HttpPost("{revisionId:int}/request-changes")]
    public async Task<IActionResult> RequestChanges(
        int revisionId,
        ReviewArticleRequest request)
    {
        var reviewerId = User.FindFirstValue(
            System.Security.Claims.ClaimTypes.NameIdentifier);

        if (string.IsNullOrEmpty(reviewerId))
            return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.Comments))
        {
            return BadRequest(new
            {
                message = "Comments are required when requesting changes."
            });
        }

        await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        var revision = await _context.ArticleRevisions
            .FirstOrDefaultAsync(r =>
                r.RevisionId == revisionId);

        if (revision == null)
            return NotFound();

        if (revision.Status != ArticleRevisionStatus.PendingReview)
        {
            return BadRequest(new
            {
                message = "This revision is not awaiting review."
            });
        }

        revision.Status = ArticleRevisionStatus.ChangesRequested;
        revision.ReviewedAt = DateTime.UtcNow;

        var review = new ArticleReview
        {
            RevisionId = revision.RevisionId,
            ReviewerId = reviewerId,
            Decision = ReviewDecision.ChangesRequested,
            Comments = request.Comments,
            ReviewedAt = DateTime.UtcNow
        };

        _context.ArticleReviews.Add(review);

        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        return Ok(new
        {
            message = "Changes requested successfully.",
            revisionId = revision.RevisionId,
            revisionStatus = revision.Status.ToString()
        });
    }


    [HttpPost("{revisionId:int}/reject")]
    public async Task<IActionResult> RejectRevision(
        int revisionId,
        ReviewArticleRequest request)
    {
        var reviewerId = User.FindFirstValue(
            System.Security.Claims.ClaimTypes.NameIdentifier);

        if (string.IsNullOrEmpty(reviewerId))
            return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.Comments))
        {
            return BadRequest(new
            {
                message = "A rejection reason is required."
            });
        }

        await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        var revision = await _context.ArticleRevisions
            .FirstOrDefaultAsync(r =>
                r.RevisionId == revisionId);

        if (revision == null)
            return NotFound();

        if (revision.Status != ArticleRevisionStatus.PendingReview)
        {
            return BadRequest(new
            {
                message = "This revision is not awaiting review."
            });
        }

        revision.Status = ArticleRevisionStatus.Rejected;
        revision.ReviewedAt = DateTime.UtcNow;

        var review = new ArticleReview
        {
            RevisionId = revision.RevisionId,
            ReviewerId = reviewerId,
            Decision = ReviewDecision.Rejected,
            Comments = request.Comments,
            ReviewedAt = DateTime.UtcNow
        };

        _context.ArticleReviews.Add(review);

        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        return Ok(new
        {
            message = "Article revision rejected.",
            revisionId = revision.RevisionId,
            revisionStatus = revision.Status.ToString()
        });
    }


}
