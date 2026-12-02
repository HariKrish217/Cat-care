import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiFetch } from "../api";

const categoryLabels = {
    "nutrition-feeding": "Nutrition & Feeding",
    "health-veterinary-care": "Health & Veterinary Care",
    "behaviour-enrichment": "Behaviour & Enrichment",
    "adoption-rescue": "Adoption & Rescue",
    "grooming-daily-care": "Grooming & Daily Care",
    "indian-climate-environment": "Indian Climate & Environment"
};

export default function Articles() {
    const [result, setResult] = useState({ articles: [], page: 1, totalPages: 0 });
    const [pageState, setPageState] = useState({ category: "", page: 1 });
    const [loadedKey, setLoadedKey] = useState("");
    const [requestError, setRequestError] = useState({ key: "", message: "" });
    const [searchParams] = useSearchParams();
    const category = searchParams.get("category") || "";
    const categoryLabel = categoryLabels[category];
    const page = pageState.category === category ? pageState.page : 1;
    const requestKey = `${category}:${page}`;
    const loading = loadedKey !== requestKey;
    const error = requestError.key === requestKey ? requestError.message : "";

    useEffect(() => {
        let active = true;
        const controller = new AbortController();
        apiFetch(`/api/articles?page=${page}&pageSize=12${category ? `&category=${encodeURIComponent(category)}` : ""}`, { signal: controller.signal })
            .then(data => {
                if (!active) return;
                setResult(data);
                setRequestError({ key: requestKey, message: "" });
                setLoadedKey(requestKey);
            })
            .catch(err => {
                if (!active || err.name === "AbortError") return;
                setRequestError({ key: requestKey, message: err.message });
                setLoadedKey(requestKey);
            });
        return () => { active = false; controller.abort(); };
    }, [page, category, requestKey]);

    return <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="mb-2 text-4xl font-bold text-slate-900">{category ? categoryLabel || "Topic stories" : "CatCare Articles"}</h1>
        <p className="mb-8 text-slate-600">{category ? `Articles published in ${categoryLabel || "this topic"}.` : "Experience-led stories and ideas for caring for India’s Indie cats."}</p>
        {category && <Link className="mb-5 inline-block text-emerald-800 hover:underline" to="/articles">← Browse all topics</Link>}
        {error && <p role="alert" className="mb-4 rounded bg-red-50 p-4 text-red-700">{error}</p>}
        {loading ? <p role="status" aria-live="polite">Loading {categoryLabel ? `${categoryLabel} articles` : "articles"}…</p> : result.articles.length === 0 ? <p>{category ? `No published articles in ${categoryLabel || "this topic"} yet.` : "No published articles yet. Please check back soon."}</p> : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.articles.map(article => <article key={article.articleId} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="mb-2 text-sm font-semibold text-emerald-700">{article.categoryName}</p>
                <h2 className="mb-2 text-xl font-bold text-slate-900"><Link to={`/articles/${article.slug}`} className="hover:underline">{article.title}</Link></h2>
                <p className="mb-4 text-slate-600">{article.summary}</p>
                <time className="text-sm text-slate-500" dateTime={article.publishedAt}>{new Date(article.publishedAt).toLocaleDateString()}</time>
            </article>)}
        </div>}
        {result.totalPages > 1 && <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Article pages">
            <button disabled={page <= 1} onClick={() => setPageState({ category, page: page - 1 })}>Previous</button>
            <span>Page {page} of {result.totalPages}</span>
            <button disabled={page >= result.totalPages} onClick={() => setPageState({ category, page: page + 1 })}>Next</button>
        </nav>}
    </main>;
}
