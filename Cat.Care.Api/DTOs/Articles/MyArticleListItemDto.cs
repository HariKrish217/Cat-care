
namespace Cat.Care.Api.DTOs.Articles;

public class MyArticleListItemDto
{
    public int ArticleId { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Summary { get; set; } = string.Empty;

    public string Slug { get; set; } = string.Empty;

    public string CategoryName { get; set; } = string.Empty;

    public string ArticleStatus { get; set; } = string.Empty;

    public string? RevisionStatus { get; set; }

    public int? RevisionNumber { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime? PublishedAt { get; set; }

    public string? ContributorName { get; set; }

    public string? ContributorEmail { get; set; }
}
