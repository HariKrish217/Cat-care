using CatCare.Core.Entities;
using Microsoft.EntityFrameworkCore;

namespace CatCare.Infrastructure.Data;

public static class CategorySeeder
{
    private static readonly (string Name, string Slug, string Description)[] Defaults =
    [
        ("Health", "health", "Health and veterinary care."),
        ("Nutrition", "nutrition", "Food, feeding, and nutrition."),
        ("Behavior", "behavior", "Understanding and supporting cat behavior."),
        ("Everyday Care", "everyday-care", "Practical guidance for daily cat care.")
    ];

    public static async Task SeedAsync(ApplicationDbContext context)
    {
        await using var transaction = await context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        foreach (var (name, slug, description) in Defaults)
        {
            if (!await context.ArticleCategories.AnyAsync(category => category.Slug == slug))
            {
                context.ArticleCategories.Add(new ArticleCategory
                {
                    Name = name,
                    Slug = slug,
                    Description = description
                });
            }
        }

        await context.SaveChangesAsync();
        await transaction.CommitAsync();
    }
}
