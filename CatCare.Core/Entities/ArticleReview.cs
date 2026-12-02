using CatCare.Core.Enums;

namespace CatCare.Core.Entities;

public class ArticleReview
{
    public int ReviewId { get; set; }

    public int RevisionId { get; set; }

    public string ReviewerId { get; set; } = string.Empty;

    public ReviewDecision Decision { get; set; }

    public string? Comments { get; set; }

    public DateTime ReviewedAt { get; set; }
        = DateTime.UtcNow;

    // Navigation property
    public ArticleRevision Revision { get; set; } = null!;
}