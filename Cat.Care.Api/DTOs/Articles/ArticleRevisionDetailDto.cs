
namespace Cat.Care.Api.DTOs.Articles;

public class ArticleRevisionDetailDto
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

    public string Status { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public string? ContributorName { get; set; }

    public string? ContributorBackground { get; set; }

    public string? ContributorEmail { get; set; }

    public string? ContributorBio { get; set; }

    public List<ArticleReferenceDto> References { get; set; } = [];
}
