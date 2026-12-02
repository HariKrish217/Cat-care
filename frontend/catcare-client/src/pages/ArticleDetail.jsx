import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../api";

export default function ArticleDetail() {
    const { slug } = useParams();
    const [article, setArticle] = useState(null);
    const [error, setError] = useState("");
    useEffect(() => { apiFetch(`/api/articles/${encodeURIComponent(slug)}`).then(setArticle).catch(err => setError(err.message)); }, [slug]);
    if (error) return <main className="mx-auto max-w-3xl p-8"><p role="alert">{error}</p><Link to="/articles">Back to articles</Link></main>;
    if (!article) return <main className="mx-auto max-w-3xl p-8">Loading article…</main>;
    return <main className="mx-auto max-w-3xl px-5 py-10">
        <Link to="/articles" className="text-emerald-700 hover:underline">← All articles</Link>
        <p className="mt-6 font-semibold text-emerald-700">{article.categoryName}</p>
        <h1 className="my-3 text-4xl font-bold text-slate-900">{article.title}</h1>
        <p className="text-lg text-slate-600">{article.summary}</p>
        <p className="my-5 text-sm text-slate-500">By {article.authorName} · {new Date(article.publishedAt).toLocaleDateString()}</p>
        {article.featuredImagePath && <img className="mb-8 max-h-[28rem] w-full rounded-xl object-cover" src={article.featuredImagePath} alt="" />}
        <article className="markdown-content"><ReactMarkdown>{article.contentMarkdown}</ReactMarkdown></article>
    </main>;
}
