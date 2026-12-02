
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

    [Required]
    [Range(1, int.MaxValue)]
    public int CategoryId { get; set; }
}
