import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { apiFetch } from "../api";

const labelFor = article => article.revisionStatus === "PendingReview" ? "Under review"
    : article.revisionStatus === "ChangesRequested" ? "Changes requested"
        : article.revisionStatus === "Rejected" ? "Rejected"
            : article.articleStatus === "Published" ? "Published" : "Draft";

export default function AuthorDashboard({ administratorMode = false }) {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [data, setData] = useState({ articles: [], totalCount: 0 });
    const [expanded, setExpanded] = useState(null);
    const [history, setHistory] = useState([]);
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [busyId, setBusyId] = useState(null);
    const submissionsPath = administratorMode ? "/admin/articles" : "/author";
    const createPath = administratorMode ? `${submissionsPath}/create` : "/author/create";
    const editPath = articleId => administratorMode ? `${submissionsPath}/${articleId}/edit` : `/author/articles/${articleId}/edit`;

    const refresh = useCallback(async () => setData(await apiFetch("/api/articles/mine?page=1&pageSize=50")), []);
    useEffect(() => {
        apiFetch("/api/articles/mine?page=1&pageSize=50")
            .then(setData).catch(err => setError(err.message)).finally(() => setLoading(false));
    }, []);

    async function showHistory(article) {
        if (expanded === article.articleId) { setExpanded(null); return; }
        setExpanded(article.articleId); setHistory([]); setReviews([]);
        try {
            const result = await apiFetch(`/api/articles/${article.articleId}/revisions`);
            setHistory(result.revisions);
            const reviewResults = await Promise.all(result.revisions.map(revision => apiFetch(`/api/articles/${article.articleId}/revisions/${revision.revisionId}/reviews`)));
            setReviews(reviewResults.flatMap(item => item.reviews));
        } catch (err) { setError(err.message); }
    }

    async function submit(articleId) {
        setBusyId(articleId); setError("");
        try { await apiFetch(`/api/articles/${articleId}/submit`, { method: "POST" }); await refresh(); }
        catch (err) { setError(err.message); }
        finally { setBusyId(null); }
    }

    if (loading) return <main className="mx-auto max-w-6xl p-6">Loading your articles…</main>;
    return <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div><h1 className="mb-2 text-3xl font-bold">{administratorMode ? "Article submissions" : "Author Dashboard"}</h1><p className="text-slate-600">Welcome back, {user?.displayName}. Manage drafts, submissions, and feedback.</p></div>
            <Link to={createPath} className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-800">{administratorMode ? "New submission" : "Create article"}</Link>
        </div>
        {error && <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-red-700">{error}</p>}
        <p className="mb-4 text-sm text-slate-500">Showing {data.articles.length} of {data.totalCount} articles.</p>
        {data.articles.length === 0 ? <section className="rounded-xl border bg-white p-8 text-center"><p className="mb-4">No article submissions have been entered yet.</p><Link className="text-emerald-700 underline" to={createPath}>Create your first draft</Link></section> :
            <div className="space-y-4">{data.articles.map(article => {
                const status = labelFor(article);
                const editable = ["Draft", "ChangesRequested"].includes(article.revisionStatus);
                const canEdit = editable || article.revisionStatus === "Rejected" || article.articleStatus === "Published";
                return <section key={article.articleId} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1"><h2 className="text-xl font-bold">{article.title || "Untitled draft"}</h2><p className="mt-1 text-sm text-slate-500">{article.categoryName} · Revision {article.revisionNumber || 1}</p>{article.contributorName && <p className="mt-1 text-sm text-slate-600">Contributor: {article.contributorName}{article.contributorEmail ? ` · ${article.contributorEmail}` : ""}</p>}<p className="mt-3 text-slate-600">{article.summary}</p></div>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm">{status}</span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-3">
                        {canEdit && <button onClick={() => navigate(editPath(article.articleId))}>Edit revision</button>}
                        {editable && <button disabled={busyId === article.articleId} onClick={() => submit(article.articleId)}>{busyId === article.articleId ? "Submitting…" : "Submit for review"}</button>}
                        <button onClick={() => showHistory(article)}>{expanded === article.articleId ? "Hide history" : "Revision history and feedback"}</button>
                        {article.articleStatus === "Published" && <Link className="self-center text-emerald-700 underline" to={`/articles/${article.slug}`}>View published article</Link>}
                    </div>
                    {expanded === article.articleId && <div className="mt-5 border-t pt-4">
                        <h3 className="mb-3 font-semibold">Revision history</h3>
                        {history.map(revision => <div key={revision.revisionId} className="mb-3 rounded-lg bg-slate-50 p-3">
                            <p className="font-medium">Revision {revision.revisionNumber}: {revision.title} {revision.isPublished && <span className="text-emerald-700">· Public version</span>}</p>
                            <p className="text-sm text-slate-600">{revision.status} · Created {new Date(revision.createdAt).toLocaleString()}</p>
                            {reviews.filter(review => review.revisionId === revision.revisionId).map(review => <div key={review.reviewId} className="mt-2 border-l-2 border-amber-400 pl-3 text-sm">
                                <p className="font-medium">{review.decision} · {review.reviewerName}</p><p>{review.comments || "No additional comments."}</p>
                            </div>)}
                        </div>)}
                        {history.length === 0 && <p className="text-sm text-slate-500">No revisions yet.</p>}
                    </div>}
                </section>;
            })}</div>}
    </main>;
}
