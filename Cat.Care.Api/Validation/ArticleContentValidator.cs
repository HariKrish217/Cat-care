using System.Text.Json;

namespace Cat.Care.Api.Validation;

public static class ArticleContentValidator
{
    private static readonly HashSet<string> Nodes = [
        "doc", "paragraph", "heading", "text", "image", "bulletList", "orderedList",
        "listItem", "blockquote", "hardBreak", "horizontalRule", "codeBlock"];
    private static readonly HashSet<string> Marks = ["bold", "italic", "underline", "strike", "code", "link"];

    public static bool TryValidate(string? json, string? markdown, out string error)
    {
        error = string.Empty;
        if (string.IsNullOrWhiteSpace(json))
        {
            if (string.IsNullOrWhiteSpace(markdown) || markdown.Trim().Length < 20)
                error = "Article content must contain at least 20 characters.";
            return error.Length == 0;
        }

        try
        {
            using var document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 32 });
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("type", out var type) || type.GetString() != "doc")
            {
                error = "Rich-text content must be a TipTap document.";
                return false;
            }

            var textLength = 0;
            if (!ValidateNode(root, ref textLength, out error)) return false;
            if (textLength < 20)
            {
                error = "Article content must contain at least 20 characters.";
                return false;
            }
            return true;
        }
        catch (JsonException)
        {
            error = "Rich-text content is not valid JSON.";
            return false;
        }
        catch (InvalidOperationException)
        {
            error = "Rich-text content has an invalid document structure.";
            return false;
        }
    }

    private static bool ValidateNode(JsonElement node, ref int textLength, out string error)
    {
        error = string.Empty;
        if (node.ValueKind != JsonValueKind.Object || !node.TryGetProperty("type", out var typeElement) ||
            typeElement.ValueKind != JsonValueKind.String || !Nodes.Contains(typeElement.GetString()!))
        {
            error = "Rich-text content contains an unsupported node.";
            return false;
        }

        var type = typeElement.GetString();
        if (type == "text" && node.TryGetProperty("text", out var text) && text.ValueKind == JsonValueKind.String)
            textLength += text.GetString()!.Length;

        if (type == "image")
        {
            if (!node.TryGetProperty("attrs", out var imageAttrs) || imageAttrs.ValueKind != JsonValueKind.Object)
            {
                error = "Images must include image attributes.";
                return false;
            }
            var src = imageAttrs.TryGetProperty("src", out var srcElement) && srcElement.ValueKind == JsonValueKind.String
                ? srcElement.GetString()
                : null;
            if (!ImagePathValidator.IsAllowed(src))
            {
                error = "Images must use an http, https, or uploaded /images/articles/ path.";
                return false;
            }
            foreach (var attribute in new[] { "alt", "caption", "credit" })
            {
                if (!imageAttrs.TryGetProperty(attribute, out var value)) continue;
                if (value.ValueKind != JsonValueKind.String)
                {
                    error = "Image alt text, captions, and credits must be text.";
                    return false;
                }
                if (value.ValueKind == JsonValueKind.String && value.GetString()!.Length > 300)
                {
                    error = "Image alt text, captions, and credits must be 300 characters or fewer.";
                    return false;
                }
            }
        }

        if (type == "heading" && node.TryGetProperty("attrs", out var attrs) &&
            attrs.TryGetProperty("level", out var level) &&
            (level.ValueKind != JsonValueKind.Number || !level.TryGetInt32(out var parsedLevel) || parsedLevel is < 1 or > 3))
        {
            error = "Headings must use levels 1 through 3.";
            return false;
        }

        if (node.TryGetProperty("marks", out var marks))
        {
            if (marks.ValueKind != JsonValueKind.Array) { error = "Rich-text marks must be an array."; return false; }
            foreach (var mark in marks.EnumerateArray())
            {
                if (!mark.TryGetProperty("type", out var markType) || markType.ValueKind != JsonValueKind.String || !Marks.Contains(markType.GetString()!))
                { error = "Rich-text content contains an unsupported mark."; return false; }
                if (markType.GetString() == "link")
                {
                    var href = mark.TryGetProperty("attrs", out var markAttrs) && markAttrs.TryGetProperty("href", out var hrefElement)
                        ? hrefElement.GetString() : null;
                    if (string.IsNullOrWhiteSpace(href) || !Uri.TryCreate(href, UriKind.Absolute, out var uri) ||
                        uri.Scheme is not ("http" or "https" or "mailto"))
                    { error = "Links must use http, https, or mailto URLs."; return false; }
                }
            }
        }

        if (node.TryGetProperty("content", out var children))
        {
            if (children.ValueKind != JsonValueKind.Array) { error = "Rich-text node content must be an array."; return false; }
            foreach (var child in children.EnumerateArray())
                if (!ValidateNode(child, ref textLength, out error)) return false;
        }
        return true;
    }
}
