using System.ComponentModel.DataAnnotations;

namespace Cat.Care.Api.DTOs.Articles;

public class ReviewArticleRequest
{
    [StringLength(2000)]
    public string? Comments { get; set; }
}