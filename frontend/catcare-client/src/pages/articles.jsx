import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";

export default function Articles() {
    const [result, setResult] = useState({ articles: [], page: 1, totalPages: 0 });
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        apiFetch(`/api/articles?page=${page}&pageSize=12`)
            .then(data => { if (active) setResult(data); })
            .catch(err => { if (active) setError(err.message); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [page]);

    return <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="mb-2 text-4xl font-bold text-slate-900">CatCare Articles</h1>
        <p className="mb-8 text-slate-600">Practical, community-reviewed guidance for happier, healthier cats.</p>
        {error && <p role="alert" className="mb-4 rounded bg-red-50 p-4 text-red-700">{error}</p>}
        {loading ? <p>Loading articles…</p> : result.articles.length === 0 ? <p>No published articles yet. Please check back soon.</p> : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.articles.map(article => <article key={article.articleId} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="mb-2 text-sm font-semibold text-emerald-700">{article.categoryName}</p>
                <h2 className="mb-2 text-xl font-bold text-slate-900"><Link to={`/articles/${article.slug}`} className="hover:underline">{article.title}</Link></h2>
                <p className="mb-4 text-slate-600">{article.summary}</p>
                <time className="text-sm text-slate-500" dateTime={article.publishedAt}>{new Date(article.publishedAt).toLocaleDateString()}</time>
            </article>)}
        </div>}
        {result.totalPages > 1 && <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Article pages">
            <button disabled={page <= 1} onClick={() => { setLoading(true); setPage(value => value - 1); }}>Previous</button>
            <span>Page {page} of {result.totalPages}</span>
            <button disabled={page >= result.totalPages} onClick={() => { setLoading(true); setPage(value => value + 1); }}>Next</button>
        </nav>}
    </main>;
}
