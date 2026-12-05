import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../api";
import { isAllowedImageSource } from "../imageSource";

export default function InlineImageControls({ editor }) {
    const inputRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [source, setSource] = useState("");
    const [alt, setAlt] = useState("");
    const [caption, setCaption] = useState("");
    const [credit, setCredit] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [selectedImage, setSelectedImage] = useState(false);

    useEffect(() => {
        const updateSelection = () => setSelectedImage(editor.isActive("image"));
        updateSelection();
        editor.on("selectionUpdate", updateSelection);
        return () => editor.off("selectionUpdate", updateSelection);
    }, [editor]);

    function togglePanel() {
        setError("");
        if (!open && selectedImage) {
            const attrs = editor.getAttributes("image");
            setSource(attrs.src || ""); setAlt(attrs.alt || ""); setCaption(attrs.caption || ""); setCredit(attrs.credit || "");
        } else if (!open) {
            setSource(""); setAlt(""); setCaption(""); setCredit("");
        }
        setOpen(value => !value);
    }

    function insert(src) {
        if (!isAllowedImageSource(src) || !src) { setError("Use a valid HTTP(S) image URL or upload an image."); return; }
        if (selectedImage) editor.chain().focus().updateAttributes("image", { src, alt: alt.trim(), caption: caption.trim(), credit: credit.trim() }).run();
        else editor.chain().focus().insertContent({ type: "image", attrs: { src, alt: alt.trim(), caption: caption.trim(), credit: credit.trim() } }).run();
        setSource(""); setAlt(""); setCaption(""); setCredit(""); setOpen(false); setError("");
    }

    function removeSelected() {
        editor.chain().focus().deleteSelection().run();
        setSelectedImage(false); setOpen(false); setSource(""); setAlt(""); setCaption(""); setCredit("");
    }

    async function upload(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setBusy(true); setError("");
        try {
            const body = new FormData(); body.append("file", file);
            const result = await apiFetch("/api/admin/images/upload", { method: "POST", body });
            insert(result.imagePath);
        } catch (err) { setError(err.message); }
        finally { setBusy(false); }
    }

    return <div className="border-b border-slate-200 p-2">
        <button type="button" className="min-h-11 rounded-md border px-3 text-sm font-medium" aria-expanded={open} onMouseDown={event => event.preventDefault()} onClick={togglePanel}>{selectedImage ? "Edit selected image" : "Insert image"}</button>
        {open && <div className="mt-3 grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2">
            <label className="text-sm font-medium sm:col-span-2">Image URL
                <input type="url" value={source} onChange={event => setSource(event.target.value)} placeholder="https://example.com/cat.jpg" className="mt-1 min-h-11 w-full rounded border p-3" />
            </label>
            <label className="text-sm font-medium sm:col-span-2">Alternative text
                <input maxLength={300} value={alt} onChange={event => setAlt(event.target.value)} className="mt-1 min-h-11 w-full rounded border p-3" />
            </label>
            {source && isAllowedImageSource(source) && <img src={source} alt={alt || "Inline image preview"} className="max-h-48 max-w-full rounded border object-contain sm:col-span-2" onError={event => { event.currentTarget.hidden = true; }} />}
            <label className="text-sm font-medium">Caption
                <input maxLength={300} value={caption} onChange={event => setCaption(event.target.value)} className="mt-1 min-h-11 w-full rounded border p-3" />
            </label>
            <label className="text-sm font-medium">Photographer or source credit
                <input maxLength={300} value={credit} onChange={event => setCredit(event.target.value)} className="mt-1 min-h-11 w-full rounded border p-3" />
            </label>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
                <button type="button" disabled={!source.trim()} onMouseDown={event => event.preventDefault()} onClick={() => insert(source.trim())} className="min-h-11 rounded bg-emerald-800 px-4 text-white disabled:opacity-50">{selectedImage ? "Save image changes" : "Insert URL image"}</button>
                <button type="button" disabled={busy} onMouseDown={event => event.preventDefault()} onClick={() => inputRef.current?.click()} className="min-h-11 rounded border px-4">{busy ? "Uploading…" : selectedImage ? "Upload replacement" : "Upload and insert"}</button>
                {selectedImage && <button type="button" onMouseDown={event => event.preventDefault()} onClick={removeSelected} className="min-h-11 rounded border border-red-300 px-4 text-red-700">Remove selected image</button>}
                <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="sr-only" onChange={upload} aria-label="Upload and insert image" />
            </div>
            <p className="text-sm text-slate-600 sm:col-span-2">External images remain hosted by the third party. Uploaded images are copied into this site's public assets.</p>
            {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
        </div>}
    </div>;
}
