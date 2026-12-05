namespace Cat.Care.Api.Validation;

public static class ImagePathValidator
{
    public static bool IsAllowed(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > 2048 || value.Any(char.IsControl))
            return false;

        if (value.StartsWith("/images/articles/", StringComparison.Ordinal))
            return !value.Contains('\\') && !value.Split('/').Any(part => part is "." or "..");

        return Uri.TryCreate(value, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https";
    }
}
