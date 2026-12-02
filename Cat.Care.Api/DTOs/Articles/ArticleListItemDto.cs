
namespace Cat.Care.Api.DTOs.Articles;

public class ArticleListItemDto
{
    public int ArticleId { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Summary { get; set; } = string.Empty;

    public string Slug { get; set; } = string.Empty;

    public string? FeaturedImagePath { get; set; }

    public string CategoryName { get; set; } = string.Empty;

    public DateTime PublishedAt { get; set; }
}
