import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { loadStaticContent } from "../staticContent";
import { setSeo } from "../seo";
import ArticleImageDisplay from "../components/ArticleImageDisplay";

const categoryLabels = {
    "nutrition-feeding": "Nutrition & Feeding",
    "health-veterinary-care": "Health & Veterinary Care",
    "behaviour-enrichment": "Behaviour & Enrichment",
    "adoption-rescue": "Adoption & Rescue",
    "grooming-daily-care": "Grooming & Daily Care",
    "indian-climate-environment": "Indian Climate & Environment"
};

export default function Articles() {
    const [result, setResult] = useState([]);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState("");
    const [searchParams] = useSearchParams();
    const category = searchParams.get("category") || "";
    const categoryLabel = categoryLabels[category];
    useEffect(() => setSeo({ title: `${categoryLabel || "Articles"} | MewsPaper`, description: category ? `Published MewsPaper articles about ${categoryLabel || "cat care"}.` : "Published MewsPaper articles about caring for cats.", path: category ? `/articles?category=${category}` : "/articles" }), [category, categoryLabel]);
    useEffect(() => {
        loadStaticContent("articles/index.json").then(setResult).catch(err => setError(err.message)).finally(() => setLoaded(true));
    }, []);
    const visibleArticles = result.filter(article => !category || article.categorySlug === category);

    return <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="mb-2 text-4xl font-bold text-slate-900">{category ? categoryLabel || "Topic stories" : "MewsPaper Articles"}</h1>
        <p className="mb-8 text-slate-600">{category ? `Articles published in ${categoryLabel || "this topic"}.` : "Experience-led stories and ideas for caring for India’s Indie cats."}</p>
        {category && <Link className="mb-5 inline-block text-emerald-800 hover:underline" to="/articles">← Browse all topics</Link>}
        {error && <p role="alert" className="mb-4 rounded bg-red-50 p-4 text-red-700">{error}</p>}
        {!loaded ? <p role="status">Loading articles…</p> : visibleArticles.length === 0 ? <p>{category ? `No published articles in ${categoryLabel || "this topic"} yet.` : "No published articles yet. Please check back soon."}</p> : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleArticles.map(article => <article key={article.slug} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <ArticleImageDisplay src={article.featuredImage} alt={article.featuredImageAlt} caption={article.featuredImageCaption} credit={article.featuredImageCredit} />
                <p className="mb-2 text-sm font-semibold text-emerald-700">{article.category}</p>
                <h2 className="mb-2 text-xl font-bold text-slate-900"><Link to={`/articles/${article.slug}`} className="hover:underline">{article.title}</Link></h2>
                <p className="mb-2 text-sm text-slate-500">By {article.contributorName || "MewsPaper"}</p>
                <p className="mb-4 text-slate-600">{article.excerpt}</p>
                <time className="text-sm text-slate-500" dateTime={article.publishedAt}>{new Date(article.publishedAt).toLocaleDateString()}</time>
            </article>)}
        </div>}
    </main>;
}
