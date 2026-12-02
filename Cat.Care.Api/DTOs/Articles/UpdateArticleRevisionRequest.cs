
using System.ComponentModel.DataAnnotations;

namespace Cat.Care.Api.DTOs.Articles;

public class UpdateArticleRevisionRequest
{
    [Required]
    [StringLength(200, MinimumLength = 5)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [StringLength(500, MinimumLength = 10)]
    public string Summary { get; set; } = string.Empty;

    [Required]
    [MinLength(20)]
    public string ContentMarkdown { get; set; } = string.Empty;

    public string? FeaturedImagePath { get; set; }
}
