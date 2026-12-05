
namespace Cat.Care.Api.DTOs.Articles;

public class ArticleReviewDto
{
    public int ReviewId { get; set; }

    public int RevisionId { get; set; }

    public string ReviewerName { get; set; } = string.Empty;

    public string Decision { get; set; } = string.Empty;

    public string? Comments { get; set; }

    public DateTime ReviewedAt { get; set; }
}
