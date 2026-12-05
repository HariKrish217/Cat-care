using CatCare.Core.Enums;
using System.Xml.Linq;

namespace CatCare.Core.Entities;

public class Article
{
    public int ArticleId { get; set; }

    public int CategoryId { get; set; }

    public string AuthorId { get; set; } = string.Empty;

    public int? PublishedRevisionId { get; set; }

    public string Slug { get; set; } = string.Empty;

    public string? ContributorName { get; set; }

    public string? ContributorBackground { get; set; }

    public string? ContributorEmail { get; set; }

    public string? ContributorBio { get; set; }

    public ArticleStatus Status { get; set; }
        = ArticleStatus.Draft;

    public DateTime CreatedAt { get; set; }
        = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    public DateTime? PublishedAt { get; set; }

    // Navigation properties
    public ArticleCategory Category { get; set; } = null!;

    public ICollection<ArticleRevision> Revisions { get; set; }
        = new List<ArticleRevision>();
}
