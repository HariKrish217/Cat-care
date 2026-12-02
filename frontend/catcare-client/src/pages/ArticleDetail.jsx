import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../api";
import RichTextEditor from "../components/LazyRichTextEditor";

export default function ArticleDetail() {
    const { slug } = useParams();
    const [article, setArticle] = useState(null);
    const [error, setError] = useState("");
    useEffect(() => { apiFetch(`/api/articles/${encodeURIComponent(slug)}`).then(setArticle).catch(err => setError(err.message)); }, [slug]);
    if (error) return <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:p-8"><p role="alert">{error}</p><Link to="/articles">Back to articles</Link></main>;
    if (!article) return <main className="mx-auto max-w-3xl px-4 py-6 sm:p-8">Loading article…</main>;
    return <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-5 sm:py-10">
        <Link to="/articles" className="text-emerald-700 hover:underline">← All articles</Link>
        <p className="mt-6 font-semibold text-emerald-700">{article.categoryName}</p>
        <h1 className="my-3 break-words text-3xl font-bold text-slate-900 sm:text-4xl">{article.title}</h1>
        <p className="text-lg text-slate-600">{article.summary}</p>
        <p className="my-5 text-sm text-slate-500">By {article.authorName} · {new Date(article.publishedAt).toLocaleDateString()}</p>
        {article.featuredImagePath && <img loading="lazy" decoding="async" className="mb-8 max-h-[28rem] w-full rounded-xl object-cover" src={article.featuredImagePath} alt="" />}
        {article.contentJson ? <div className="mx-auto max-w-prose"><RichTextEditor readOnly contentJson={article.contentJson} /></div> : <article className="markdown-content mx-auto max-w-prose text-base sm:text-lg"><ReactMarkdown>{article.contentMarkdown}</ReactMarkdown></article>}
    </main>;
}
