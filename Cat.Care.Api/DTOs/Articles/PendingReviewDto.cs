namespace Cat.Care.Api.DTOs.Articles;

public class PendingReviewDto
{
    public int RevisionId { get; set; }

    public int ArticleId { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Summary { get; set; } = string.Empty;

    public string Slug { get; set; } = string.Empty;

    public string CategoryName { get; set; } = string.Empty;

    public string AuthorName { get; set; } = string.Empty;

    public string? ContributorName { get; set; }

    public DateTime? SubmittedAt { get; set; }

    public int RevisionNumber { get; set; }
}
