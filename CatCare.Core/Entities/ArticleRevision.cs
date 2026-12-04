using CatCare.Core.Enums;

namespace CatCare.Core.Entities;

public class ArticleRevision
{
    public int RevisionId { get; set; }

    public int ArticleId { get; set; }

    public int RevisionNumber { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Summary { get; set; } = string.Empty;

    public string ContentMarkdown { get; set; } = string.Empty;

    public string? ContentJson { get; set; }

    public string? FeaturedImagePath { get; set; }

    public string? FeaturedImageAlt { get; set; }

    public string? FeaturedImageCaption { get; set; }

    public string? FeaturedImageCredit { get; set; }

    public string? ContributorName { get; set; }

    public string? ContributorBackground { get; set; }

    public string? ContributorEmail { get; set; }

    public string? ContributorBio { get; set; }

    public ArticleRevisionStatus Status { get; set; }
        = ArticleRevisionStatus.Draft;

    public DateTime CreatedAt { get; set; }
        = DateTime.UtcNow;

    public DateTime? SubmittedAt { get; set; }

    public DateTime? ReviewedAt { get; set; }

    // Navigation properties
    public Article Article { get; set; } = null!;

    public ICollection<ArticleReview> Reviews { get; set; }
        = new List<ArticleReview>();

    public ICollection<ArticleReference> References { get; set; }
        = new List<ArticleReference>();
}
