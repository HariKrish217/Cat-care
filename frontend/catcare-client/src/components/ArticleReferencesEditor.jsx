export default function ArticleReferencesEditor({ references, onChange }) {
    function update(index, key, value) {
        onChange(references.map((reference, current) => current === index ? { ...reference, [key]: value } : reference));
    }

    return <section aria-labelledby="article-references-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="article-references-heading" className="text-lg font-semibold">References</h2>
            <button type="button" className="min-h-11 rounded-lg border px-4" onClick={() => onChange([...references, { title: "", sourceName: "", sourceUrl: "" }])}>Add reference</button>
        </div>
        {references.map((reference, index) => <fieldset key={index} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
            <legend className="px-1 text-sm font-medium">Reference {index + 1}</legend>
            <label className="block text-sm font-medium">Reference title
                <input className="mt-1 min-h-11 w-full rounded border p-3" required maxLength={200} value={reference.title} onChange={event => update(index, "title", event.target.value)} />
            </label>
            <label className="block text-sm font-medium">Source or publisher (optional)
                <input className="mt-1 min-h-11 w-full rounded border p-3" maxLength={150} value={reference.sourceName || ""} onChange={event => update(index, "sourceName", event.target.value)} />
            </label>
            <label className="block text-sm font-medium sm:col-span-2">Source URL
                <input className="mt-1 min-h-11 w-full rounded border p-3" type="url" required maxLength={2048} value={reference.sourceUrl} onChange={event => update(index, "sourceUrl", event.target.value)} />
            </label>
            <div className="sm:col-span-2">
                <button type="button" className="min-h-11 text-red-700 underline" onClick={() => onChange(references.filter((_, current) => current !== index))}>Remove reference</button>
            </div>
        </fieldset>)}
        {references.length === 0 && <p className="text-sm text-slate-600">No references added.</p>}
    </section>;
}
