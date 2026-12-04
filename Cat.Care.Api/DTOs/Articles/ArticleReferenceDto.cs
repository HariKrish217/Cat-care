namespace Cat.Care.Api.DTOs.Articles;

public class ArticleReferenceDto
{
    public string Title { get; set; } = string.Empty;

    public string? SourceName { get; set; }

    public string SourceUrl { get; set; } = string.Empty;
}
