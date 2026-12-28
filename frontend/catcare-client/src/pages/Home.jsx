import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadStaticContent } from "../staticContent";
import heroImage from "../assets/catcare-hero-cat.webp";
import { setSeo } from "../seo";
import ArticleImageDisplay from "../components/ArticleImageDisplay";

const categoryOrder = [
    "nutrition-feeding",
    "health-veterinary-care",
    "behaviour-enrichment",
    "adoption-rescue",
    "grooming-daily-care",
    "indian-climate-environment"
];

export default function Home() {
    const [categories, setCategories] = useState([]);
    const [articles, setArticles] = useState([]);
    useEffect(() => setSeo({ title: "MewsPaper — A better world for every cat", description: "Articles, ideas and practical knowledge for better cat care.", path: "/" }), []);
    useEffect(() => {
        loadStaticContent("categories.json").then(setCategories).catch(() => setCategories([]));
        loadStaticContent("articles/index.json").then(data => setArticles(data.slice(0, 3))).catch(() => setArticles([]));
    }, []);
    const orderedCategories = [...categories].sort((first, second) =>
        categoryOrder.indexOf(first.slug) - categoryOrder.indexOf(second.slug));

    return <main className="home-page">
        <section className="home-hero-section bg-[#f2eee4] px-5 py-10 text-[#173e32] md:py-16">
            <div className="home-hero-panel mx-auto grid max-w-6xl items-center gap-8 overflow-hidden rounded-[2rem] bg-[#e5e9d9] md:grid-cols-2">
                <div className="px-7 py-10 md:px-12 md:py-14">
                    <p className="mb-4 text-sm font-bold tracking-[.18em] text-emerald-800">ARTICLES AND KNOWLEDGE FOR BETTER CAT CARE</p>
                    <h1 className="mb-5 max-w-xl text-4xl font-bold leading-tight md:text-6xl">A better world for every cat.</h1>
                    <h2 className="mb-3 max-w-lg text-lg font-semibold leading-relaxed text-slate-800">Stories, experiences and knowledge about cats.</h2>
                    <p className="mb-8 max-w-lg text-lg leading-relaxed text-slate-700">MewsPaper is a place for sharing articles, experiences, and practical knowledge inspired by a love for cats and a desire to understand them better. Explore cat care, behaviour, health, nutrition, welfare, and the everyday experiences of living with cats, with an initial focus on Indian Indie cats.</p>
                    <Link to="/articles" className="inline-block rounded-full bg-emerald-800 px-6 py-3 font-semibold text-white hover:bg-emerald-900">Read the articles</Link>
                </div>
                <div className="h-72 md:h-full md:min-h-[28rem]">
                    <img src={heroImage} alt="A ginger cat sleeping on a chair by a window" className="h-full w-full object-cover" />
                </div>
            </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-14 md:py-20">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div><p className="mb-2 text-sm font-bold uppercase tracking-widest text-emerald-700">Explore by topic</p><h2 className="text-3xl font-bold text-slate-900">Care for every part of cat life</h2></div>
                <Link to="/articles" className="font-semibold text-emerald-800 hover:underline">All articles →</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {orderedCategories.map(category => <Link key={category.slug} to={`/articles?category=${encodeURIComponent(category.slug)}`} className="group rounded-2xl border border-emerald-100 bg-white p-6 transition hover:-translate-y-1 hover:border-emerald-300 hover:shadow-lg">
                    <h3 className="mb-2 text-xl font-bold text-slate-900 group-hover:text-emerald-800">{category.name}</h3>
                    <p className="leading-relaxed text-slate-600">{category.description}</p>
                    <span className="mt-5 inline-block text-sm font-semibold text-emerald-800">Explore topic →</span>
                </Link>)}
            </div>
        </section>

        <section className="home-community-section bg-[#f5f2e9] px-5 py-14 md:py-18">
            <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[.85fr_1.15fr] md:items-center">
                <div><p className="mb-2 text-sm font-bold uppercase tracking-widest text-emerald-700">OUR APPROACH</p><h2 className="mb-4 text-3xl font-bold text-slate-900">Learning about cats, sharing what we learn.</h2><p className="leading-relaxed text-slate-600">MewsPaper brings together practical articles, personal experiences, useful knowledge, research, and perspectives from people who care about cats. We aim to make cat-care information approachable while recognising that every cat is different.</p><p className="mt-3 leading-relaxed text-slate-600">Our articles are intended to inform and encourage learning, but they do not replace advice from qualified veterinary professionals.</p><Link className="mt-4 inline-block font-semibold text-emerald-800" to="/about">About MewsPaper →</Link></div>
                <div><h3 className="mb-4 text-xl font-bold text-slate-900">Latest stories</h3>{articles.length ? <div className="grid gap-3">{articles.map(article => <Link key={article.slug} to={`/articles/${article.slug}`} className="rounded-xl border border-slate-200 bg-white p-4 hover:border-emerald-300"><ArticleImageDisplay src={article.featuredImage} alt={article.featuredImageAlt} caption={article.featuredImageCaption} credit={article.featuredImageCredit} /><span className="text-sm font-semibold text-emerald-700">{article.category}</span><span className="mt-1 block text-lg font-bold text-slate-900">{article.title}</span><span className="mt-1 block text-sm text-slate-500">By {article.contributorName || "MewsPaper"}</span><span className="mt-1 block text-sm text-slate-600">{article.summary || article.excerpt}</span></Link>)}</div> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-slate-600">Community stories are on their way.</p>}</div>
            </div>
        </section>
    </main>;
}
