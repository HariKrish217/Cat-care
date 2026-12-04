using System.ComponentModel.DataAnnotations;

namespace Cat.Care.Api.DTOs.Articles;

public class ArticleReferenceRequest
{
    [Required]
    [StringLength(200, MinimumLength = 1)]
    public string Title { get; set; } = string.Empty;

    [StringLength(150)]
    public string? SourceName { get; set; }

    [Required]
    [Url]
    [StringLength(2048)]
    public string SourceUrl { get; set; } = string.Empty;
}
