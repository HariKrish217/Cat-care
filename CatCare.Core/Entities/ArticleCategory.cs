namespace CatCare.Core.Entities;

public class ArticleCategory
{
    public int CategoryId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Slug { get; set; } = string.Empty;

    public string? Description { get; set; }

    public ICollection<Article> Articles { get; set; }
        = new List<Article>();
}