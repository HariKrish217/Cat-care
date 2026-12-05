import { useCallback, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { apiFetch, jsonBody } from "../api";
import RichTextEditor from "../components/LazyRichTextEditor";

export default function AdminDashboard() {
    const [reviews, setReviews] = useState([]);
    const [selected, setSelected] = useState(null);
    const [comments, setComments] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [exportBusy, setExportBusy] = useState(false);
    const [exportError, setExportError] = useState("");
    const [exportResult, setExportResult] = useState(null);
    const refresh = useCallback(async () => setReviews((await apiFetch("/api/admin/reviews/pending")).reviews), []);
    useEffect(() => {
        apiFetch("/api/admin/reviews/pending")
            .then(data => setReviews(data.reviews))
            .catch(err => setError(err.message))
            .finally(() => setLoading(false));
    }, []);

    async function openReview(item) {
        setSelected(null); setError("");
        try { setSelected(await apiFetch(`/api/admin/reviews/${item.revisionId}`)); }
        catch (err) { setError(err.message); }
    }

    async function decide(decision) {
        if (decision !== "approve" && !comments.trim()) { setError("Add feedback before requesting changes or rejecting this revision."); return; }
        setBusy(true); setError("");
        try {
            await apiFetch(`/api/admin/reviews/${selected.revisionId}/${decision}`, { method: "POST", body: jsonBody({ comments }) });
            setSelected(null); setComments(""); await refresh();
        } catch (err) { setError(err.message); }
        finally { setBusy(false); }
    }

    async function exportPublishedContent() {
        setExportBusy(true);
        setExportError("");
        try {
            const result = await apiFetch("/api/admin/publishing/export", { method: "POST" });
            setExportResult(result);
        } catch (err) {
            setExportError(err.message || "The published content export failed. Please try again.");
        } finally {
            setExportBusy(false);
        }
    }

    return <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="mb-2 text-3xl font-bold">Administrator review queue</h1>
        <p className="mb-6 text-slate-600">Review submitted revisions. Approval publishes that revision while preserving the previous public version until then.</p>
        <section id="publishing" aria-labelledby="publishing-heading" className="mb-8 rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                    <h2 id="publishing-heading" className="text-xl font-bold text-emerald-950">Static publishing</h2>
                    <p className="mt-1 max-w-3xl text-sm leading-relaxed text-emerald-950/80">Approving an article publishes it in the editorial database. Export published content when you want to update the public website’s static files.</p>
                    {exportResult && <p role="status" aria-live="polite" className="mt-3 text-sm font-medium text-emerald-900">Export complete: {exportResult.exportedArticles} {exportResult.exportedArticles === 1 ? "article" : "articles"} and {exportResult.categories} {exportResult.categories === 1 ? "category" : "categories"}.</p>}
                    {exportError && <p role="alert" className="mt-3 text-sm font-medium text-red-800">Export failed: {exportError}</p>}
                </div>
                <button type="button" onClick={exportPublishedContent} disabled={exportBusy} className="min-h-11 shrink-0 rounded-lg bg-emerald-800 px-5 py-2.5 font-semibold text-white hover:bg-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60">
                    {exportBusy ? "Exporting…" : "Export published content"}
                </button>
            </div>
        </section>
        {error && <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-red-700">{error}</p>}
        <div className="grid gap-6 lg:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.5fr)]">
            <section id="reviews" className="space-y-3" aria-label="Pending revisions">
                <h2 className="text-xl font-semibold">Pending ({reviews.length})</h2>
                {loading && <p role="status" className="rounded border bg-white p-4 text-slate-600">Loading review queue…</p>}
                {!loading && reviews.length === 0 && <p className="rounded border bg-white p-4 text-slate-600">No revisions are waiting for review.</p>}
                {reviews.map(item => <button key={item.revisionId} onClick={() => openReview(item)} className={`block w-full rounded-lg border p-4 text-left ${selected?.revisionId === item.revisionId ? "border-emerald-700 bg-emerald-50" : "bg-white"}`}>
                    <span className="block font-semibold">{item.title}</span><span className="mt-1 block text-sm text-slate-600">{item.contributorName || item.authorName} · Revision {item.revisionNumber}</span><span className="mt-2 block text-sm text-slate-500">{item.categoryName}</span>
                </button>)}
            </section>
            <section className="min-w-0">
                {!selected ? <div className="rounded-xl border bg-white p-5 text-slate-500 sm:p-8">Select a submission to read its full revision.</div> : <article className="min-w-0 rounded-xl border bg-white p-4 shadow-sm sm:p-6">
                    <p className="font-semibold text-emerald-700">{selected.categoryName} · {selected.contributorName || selected.authorName}</p>
                    {(selected.contributorBackground || selected.contributorEmail) && <p className="mt-1 text-sm text-slate-600">{selected.contributorBackground}{selected.contributorBackground && selected.contributorEmail ? " · " : ""}{selected.contributorEmail && `Private contact: ${selected.contributorEmail}`}</p>}
                    <h2 className="my-2 text-3xl font-bold">{selected.title}</h2>
                    <p className="mb-5 text-slate-600">{selected.summary}</p>
                    {selected.contributorBio && <p className="mb-5 text-sm text-slate-600">{selected.contributorBio}</p>}
                    <div className="mb-6">{selected.contentJson ? <RichTextEditor readOnly contentJson={selected.contentJson} /> : <div className="markdown-content"><ReactMarkdown>{selected.contentMarkdown}</ReactMarkdown></div>}</div>
                    {selected.references?.length > 0 && <section className="mb-6 rounded-lg border p-4"><h3 className="mb-2 font-semibold">References</h3><ul className="list-inside list-disc space-y-1">{selected.references.map((reference, index) => <li key={`${reference.sourceUrl}-${index}`}><a className="text-emerald-700 underline" href={reference.sourceUrl} target="_blank" rel="noreferrer">{reference.title}</a>{reference.sourceName && ` — ${reference.sourceName}`}</li>)}</ul></section>}
                    <label className="block font-medium">Review feedback<textarea className="mt-2 w-full rounded-lg border p-3" rows={4} maxLength={2000} value={comments} onChange={event => setComments(event.target.value)} placeholder="Explain the changes needed or the reason for rejection." /></label>
                    <div className="mt-4 flex flex-wrap gap-3">
                        <button disabled={busy} onClick={() => decide("approve")}>Approve and publish</button>
                        <button disabled={busy} onClick={() => decide("request-changes")}>Request changes</button>
                        <button disabled={busy} onClick={() => decide("reject")}>Reject</button>
                    </div>
                </article>}
            </section>
        </div>
    </main>;
}
