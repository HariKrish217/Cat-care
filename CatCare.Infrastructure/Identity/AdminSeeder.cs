using Microsoft.AspNetCore.Identity;

namespace CatCare.Infrastructure.Identity;

public static class AdminSeeder
{
    public static async Task SeedAsync(
        UserManager<ApplicationUser> userManager,
        string? email,
        string? password)
    {
        if (string.IsNullOrWhiteSpace(email) && string.IsNullOrWhiteSpace(password))
            return;

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
            throw new InvalidOperationException("Both CatCare:BootstrapAdmin:Email and CatCare:BootstrapAdmin:Password must be configured together.");

        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            user = new ApplicationUser { UserName = email, Email = email, EmailConfirmed = true };
            var createResult = await userManager.CreateAsync(user, password);
            if (!createResult.Succeeded)
            {
                throw new InvalidOperationException(string.Join("; ", createResult.Errors.Select(error => error.Description)));
            }
        }
        else if (!await userManager.IsInRoleAsync(user, "Administrator"))
        {
            throw new InvalidOperationException("The configured bootstrap administrator email already belongs to a non-administrator. Use a dedicated new account or provision the role through a controlled administrative process.");
        }

        if (!await userManager.IsInRoleAsync(user, "Administrator"))
        {
            var roleResult = await userManager.AddToRoleAsync(user, "Administrator");
            if (!roleResult.Succeeded)
            {
                throw new InvalidOperationException(string.Join("; ", roleResult.Errors.Select(error => error.Description)));
            }
        }
    }
}
