using CatCare.Core.Entities;
using Microsoft.EntityFrameworkCore;

namespace CatCare.Infrastructure.Data;

public static class CategorySeeder
{
    private static readonly (string Name, string Slug, string Description, string? LegacySlug)[] Defaults =
    [
        ("Nutrition & Feeding", "nutrition-feeding", "Food, hydration, and dietary requirements.", "nutrition"),
        ("Health & Veterinary Care", "health-veterinary-care", "Vaccination, illness, prevention, and sterilisation.", "health"),
        ("Behaviour & Enrichment", "behaviour-enrichment", "Training, socialisation, and mental stimulation.", "behavior"),
        ("Adoption & Rescue", "adoption-rescue", "Rescue, adoption, community cats, and TNR.", null),
        ("Grooming & Daily Care", "grooming-daily-care", "Hygiene, grooming, and litter management.", "everyday-care"),
        ("Indian Climate & Environment", "indian-climate-environment", "Summer, monsoon, and indoor and outdoor safety.", null)
    ];

    public static async Task SeedAsync(ApplicationDbContext context)
    {
        await using var transaction = await context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        foreach (var (name, slug, description, legacySlug) in Defaults)
        {
            var category = await context.ArticleCategories.FirstOrDefaultAsync(item => item.Slug == slug)
                ?? (legacySlug is null ? null : await context.ArticleCategories.FirstOrDefaultAsync(item => item.Slug == legacySlug));
            if (category is null)
            {
                context.ArticleCategories.Add(new ArticleCategory
                {
                    Name = name,
                    Slug = slug,
                    Description = description
                });
            }
            else
            {
                category.Name = name;
                category.Slug = slug;
                category.Description = description;
            }
        }

        await context.SaveChangesAsync();
        await transaction.CommitAsync();
    }
}
