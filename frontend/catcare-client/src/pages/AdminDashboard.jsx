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

    if (loading) return <main className="mx-auto max-w-6xl p-6">Loading review queue…</main>;
    return <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="mb-2 text-3xl font-bold">Administrator review queue</h1>
        <p className="mb-6 text-slate-600">Review submitted revisions. Approval publishes that revision while preserving the previous public version until then.</p>
        {error && <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-red-700">{error}</p>}
        <div className="grid gap-6 lg:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.5fr)]">
            <section id="reviews" className="space-y-3" aria-label="Pending revisions">
                <h2 className="text-xl font-semibold">Pending ({reviews.length})</h2>
                {reviews.length === 0 && <p className="rounded border bg-white p-4 text-slate-600">No revisions are waiting for review.</p>}
                {reviews.map(item => <button key={item.revisionId} onClick={() => openReview(item)} className={`block w-full rounded-lg border p-4 text-left ${selected?.revisionId === item.revisionId ? "border-emerald-700 bg-emerald-50" : "bg-white"}`}>
                    <span className="block font-semibold">{item.title}</span><span className="mt-1 block text-sm text-slate-600">{item.authorName} · Revision {item.revisionNumber}</span><span className="mt-2 block text-sm text-slate-500">{item.categoryName}</span>
                </button>)}
            </section>
            <section className="min-w-0">
                {!selected ? <div className="rounded-xl border bg-white p-5 text-slate-500 sm:p-8">Select a submission to read its full revision.</div> : <article className="min-w-0 rounded-xl border bg-white p-4 shadow-sm sm:p-6">
                    <p className="font-semibold text-emerald-700">{selected.categoryName} · {selected.authorName}</p>
                    <h2 className="my-2 text-3xl font-bold">{selected.title}</h2>
                    <p className="mb-5 text-slate-600">{selected.summary}</p>
                    <div className="mb-6">{selected.contentJson ? <RichTextEditor readOnly contentJson={selected.contentJson} /> : <div className="markdown-content"><ReactMarkdown>{selected.contentMarkdown}</ReactMarkdown></div>}</div>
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
