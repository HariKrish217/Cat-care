export function isAllowedImageSource(value) {
    if (!value) return true;
    if (value.startsWith("/images/articles/") && !value.includes("\\") && !value.split("/").some(part => part === "." || part === "..")) return true;
    try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
}
