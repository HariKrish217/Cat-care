using CatCare.Core.Entities;
using Microsoft.AspNetCore.Identity;

namespace CatCare.Infrastructure.Identity;

public class ApplicationUser : IdentityUser
{
    public string? DisplayName { get; set; }

    public DateTime CreatedAt { get; set; }
        = DateTime.UtcNow;

    public ICollection<Article> Articles { get; set; }
        = new List<Article>();

    public ICollection<ArticleReview> Reviews { get; set; }
        = new List<ArticleReview>();
}