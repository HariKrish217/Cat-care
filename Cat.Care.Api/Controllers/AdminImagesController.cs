using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Cat.Care.Api.Controllers;

[ApiController]
[Route("api/admin/images")]
[Authorize(Roles = "Administrator")]
public sealed class AdminImagesController(IConfiguration configuration, IWebHostEnvironment environment) : ControllerBase
{
    private const long HardRequestLimit = 20 * 1024 * 1024 + 64 * 1024;
    private const long DefaultMaximumBytes = 5 * 1024 * 1024;

    [HttpPost("upload")]
    [RequestSizeLimit(HardRequestLimit)]
    public async Task<IActionResult> Upload([FromForm] IFormFile? file, CancellationToken cancellationToken)
    {
        var maximumBytes = configuration.GetValue("ArticleImages:MaxUploadBytes", DefaultMaximumBytes);
        if (maximumBytes <= 0 || maximumBytes > 20 * 1024 * 1024)
            maximumBytes = DefaultMaximumBytes;

        if (file is null || file.Length == 0)
            return BadRequest(new { message = "Choose a JPEG, PNG, or WebP image to upload." });
        if (file.Length > maximumBytes)
            return BadRequest(new { message = $"Image exceeds the {maximumBytes / 1024 / 1024} MB upload limit." });

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var format = extension switch
        {
            ".jpg" or ".jpeg" => "jpeg",
            ".png" => "png",
            ".webp" => "webp",
            _ => null
        };
        if (format is null)
            return BadRequest(new { message = "Only JPEG, PNG, and WebP images are supported." });

        await using var buffer = new MemoryStream();
        await file.CopyToAsync(buffer, cancellationToken);
        var bytes = buffer.ToArray();
        if (!MatchesImageSignature(bytes, format))
            return BadRequest(new { message = "The file contents do not match a supported image format." });

        var configuredDirectory = configuration["ArticleImages:StorageDirectory"];
        var directory = Path.GetFullPath(string.IsNullOrWhiteSpace(configuredDirectory)
            ? Path.Combine(environment.ContentRootPath, "..", "frontend", "catcare-client", "public", "images", "articles")
            : Path.IsPathRooted(configuredDirectory)
                ? configuredDirectory
                : Path.Combine(environment.ContentRootPath, configuredDirectory));

        var fileName = $"{Guid.NewGuid():N}{(format == "jpeg" ? ".jpg" : $".{format}")}";
        Directory.CreateDirectory(directory);
        var destination = Path.GetFullPath(Path.Combine(directory, fileName));
        var directoryPrefix = directory.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + Path.DirectorySeparatorChar;
        if (!destination.StartsWith(directoryPrefix, StringComparison.OrdinalIgnoreCase))
            return Problem("Image path validation failed.", statusCode: StatusCodes.Status422UnprocessableEntity);

        await System.IO.File.WriteAllBytesAsync(destination, bytes, cancellationToken);
        var contentType = format switch { "jpeg" => "image/jpeg", "png" => "image/png", _ => "image/webp" };
        return Ok(new { imagePath = $"/images/articles/{fileName}", contentType, sizeBytes = bytes.LongLength });
    }

    private static bool MatchesImageSignature(byte[] bytes, string format) => format switch
    {
        "png" => bytes.Length >= 24 && bytes.AsSpan(0, 8).SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }) &&
                 bytes.AsSpan(12, 4).SequenceEqual("IHDR"u8) && ReadUInt32BigEndian(bytes, 16) > 0 && ReadUInt32BigEndian(bytes, 20) > 0,
        "jpeg" => bytes.Length >= 4 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[^2] == 0xFF && bytes[^1] == 0xD9,
        "webp" => bytes.Length >= 16 && bytes.AsSpan(0, 4).SequenceEqual("RIFF"u8) && bytes.AsSpan(8, 4).SequenceEqual("WEBP"u8),
        _ => false
    };

    private static uint ReadUInt32BigEndian(byte[] bytes, int offset) =>
        ((uint)bytes[offset] << 24) | ((uint)bytes[offset + 1] << 16) | ((uint)bytes[offset + 2] << 8) | bytes[offset + 3];
}
