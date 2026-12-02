namespace CatCare.Core.Entities;

public class ArticleReference
{
    public int ReferenceId { get; set; }

    public int RevisionId { get; set; }

    public string Title { get; set; } = string.Empty;

    public string? SourceName { get; set; }

    public string SourceUrl { get; set; } = string.Empty;

    // Navigation property
    public ArticleRevision Revision { get; set; } = null!;
}