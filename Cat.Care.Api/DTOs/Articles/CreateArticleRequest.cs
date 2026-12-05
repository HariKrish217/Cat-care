
using System.ComponentModel.DataAnnotations;

namespace Cat.Care.Api.DTOs.Articles;

public class CreateArticleRequest
{
    [Required]
    [StringLength(200, MinimumLength = 5)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [StringLength(500, MinimumLength = 10)]
    public string Summary { get; set; } = string.Empty;

    [StringLength(1_000_000)]
    public string? ContentMarkdown { get; set; }

    [StringLength(1_000_000)]
    public string? ContentJson { get; set; }

    [StringLength(2048)]
    public string? FeaturedImagePath { get; set; }

    [StringLength(300)]
    public string? FeaturedImageAlt { get; set; }

    [StringLength(300)]
    public string? FeaturedImageCaption { get; set; }

    [StringLength(300)]
    public string? FeaturedImageCredit { get; set; }

    [Required]
    [Range(1, int.MaxValue)]
    public int CategoryId { get; set; }

    [Required]
    [StringLength(160, MinimumLength = 1)]
    public string ContributorName { get; set; } = string.Empty;

    [StringLength(300)]
    public string? ContributorBackground { get; set; }

    [EmailAddress]
    [StringLength(320)]
    public string? ContributorEmail { get; set; }

    [StringLength(1000)]
    public string? ContributorBio { get; set; }

    public List<ArticleReferenceRequest> References { get; set; } = [];
}
