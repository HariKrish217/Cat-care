import { useState } from "react";
import { apiFetch } from "../api";
import { isAllowedImageSource } from "../imageSource";

function ImagePreview({ src, alt }) {
    const [failed, setFailed] = useState(false);
    if (!src) return null;
    if (failed) return <p className="mt-2 rounded bg-amber-50 p-3 text-sm text-amber-800">Image preview is unavailable. Check the URL or upload the image again.</p>;
    return <img className="mt-3 max-h-64 w-auto max-w-full rounded-lg border object-contain" src={src} alt={alt || "Featured image preview"} onError={() => setFailed(true)} />;
}

export default function ArticleImageField({ image, onChange }) {
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");
    const localImage = image.path.startsWith("/images/articles/");

    function update(name, value) { onChange(previous => ({ ...previous, [name]: value })); }

    async function upload(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setError("");
        setUploading(true);
        try {
            const body = new FormData();
            body.append("file", file);
            const result = await apiFetch("/api/admin/images/upload", { method: "POST", body });
            onChange(previous => ({ ...previous, path: result.imagePath }));
        } catch (err) { setError(err.message); }
        finally { setUploading(false); }
    }

    return <section className="space-y-3 rounded-lg border border-slate-200 p-4" aria-label="Featured image">
        <h2 className="text-lg font-semibold">Featured image <span className="text-sm font-normal text-slate-500">(optional)</span></h2>
        <p className="text-sm text-slate-600">Use an administrator upload stored with the website, or an external HTTP(S) image URL. External images depend on their host remaining available.</p>
        <label className="block font-medium">External image URL
            <input type="url" value={localImage ? "" : image.path} onChange={event => { update("path", event.target.value); setError(""); }} placeholder="https://example.com/cat.jpg" className="mt-1 min-h-11 w-full rounded border p-3" />
        </label>
        <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded bg-emerald-800 px-4 text-white hover:bg-emerald-900">
                {uploading ? "Uploading…" : localImage ? "Replace uploaded image" : "Upload from computer"}
                <input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="sr-only" disabled={uploading} onChange={upload} aria-label="Upload featured image" />
            </label>
            {localImage && <span className="text-sm text-emerald-800">Uploaded to this site's public assets</span>}
            {image.path && <button type="button" className="min-h-11 rounded border px-4" onClick={() => onChange({ path: "", alt: "", caption: "", credit: "" })}>Remove image</button>}
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {!isAllowedImageSource(image.path) && <p role="alert" className="text-sm text-red-700">Enter a valid HTTP(S) URL or use an uploaded image.</p>}
        <ImagePreview key={image.path} src={isAllowedImageSource(image.path) ? image.path : ""} alt={image.alt} />
        <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-medium sm:col-span-2">Alternative text
                <input maxLength={300} value={image.alt} onChange={event => update("alt", event.target.value)} className="mt-1 min-h-11 w-full rounded border p-3" placeholder="Describe the image for readers who cannot see it" />
            </label>
            <label className="block font-medium">Caption (optional)
                <input maxLength={300} value={image.caption} onChange={event => update("caption", event.target.value)} className="mt-1 min-h-11 w-full rounded border p-3" />
            </label>
            <label className="block font-medium">Photographer or source credit (optional)
                <input maxLength={300} value={image.credit} onChange={event => update("credit", event.target.value)} className="mt-1 min-h-11 w-full rounded border p-3" />
            </label>
        </div>
    </section>;
}
