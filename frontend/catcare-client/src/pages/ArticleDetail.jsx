import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Link, useParams } from "react-router-dom";
import { loadStaticContent } from "../staticContent";
import { setSeo } from "../seo";
import TipTapContent from "../components/TipTapContent";
import ArticleImageDisplay from "../components/ArticleImageDisplay";

export default function ArticleDetail() {
    const { slug } = useParams();
    const [article, setArticle] = useState(null);
    const [error, setError] = useState("");
    useEffect(() => { loadStaticContent("articles/index.json").then(articles => { const found = articles.find(item => item.slug === slug); if (!found) throw new Error("Article not found."); setArticle(found); }).catch(err => setError(err.message)); }, [slug]);
    useEffect(() => { if (article) setSeo({ title: `${article.title} | MewsPaper`, description: article.excerpt, path: `/articles/${article.slug}`, type: "article", image: article.featuredImage || "/favicon.png", jsonLd: { "@context": "https://schema.org", "@type": "Article", headline: article.title, description: article.excerpt, datePublished: article.publishedAt, image: article.featuredImage ? [article.featuredImage] : undefined, publisher: { "@type": "Organization", name: "MewsPaper" } } }); }, [article]);
    if (error) return <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:p-8"><h1 className="text-3xl font-bold">Article not found</h1><p role="alert" className="my-4">This article is not available in the published edition.</p><Link to="/articles">Back to articles</Link></main>;
    if (!article) return <main className="mx-auto max-w-3xl px-4 py-6 sm:p-8">Loading article…</main>;
    return <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-5 sm:py-10">
        <Link to="/articles" className="text-emerald-700 hover:underline">← All articles</Link>
        <p className="mt-6 font-semibold text-emerald-700">{article.category}</p>
        <h1 className="my-3 break-words text-3xl font-bold text-slate-900 sm:text-4xl">{article.title}</h1>
        <p className="text-lg text-slate-600">{article.excerpt}</p>
        <div className="my-5 text-sm text-slate-500"><p>{article.contributorName || "MewsPaper"}{article.contributorBackground ? ` · ${article.contributorBackground}` : ""} · {new Date(article.publishedAt).toLocaleDateString()}</p>{article.contributorBio && <p className="mt-2 max-w-prose">{article.contributorBio}</p>}</div>
        <ArticleImageDisplay src={article.featuredImage} alt={article.featuredImageAlt} caption={article.featuredImageCaption} credit={article.featuredImageCredit} featured />
        {article.contentJson ? <div className="mx-auto max-w-prose"><TipTapContent contentJson={article.contentJson} fallbackMarkdown={article.contentMarkdown} articleTitle={article.title} /></div> : <article className="markdown-content mx-auto max-w-prose text-base sm:text-lg"><ReactMarkdown>{article.contentMarkdown}</ReactMarkdown></article>}
        {article.references?.length > 0 && <section className="mx-auto mt-10 max-w-prose border-t pt-6"><h2 className="mb-3 text-xl font-semibold">References</h2><ol className="list-inside list-decimal space-y-2 text-sm text-slate-700">{article.references.map((reference, index) => <li key={`${reference.sourceUrl}-${index}`}><a className="break-all text-emerald-700 underline" href={reference.sourceUrl} target="_blank" rel="noreferrer">{reference.title}</a>{reference.sourceName && ` — ${reference.sourceName}`}</li>)}</ol></section>}
    </main>;
}
