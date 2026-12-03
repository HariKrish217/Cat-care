import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";
import heroImage from "../assets/catcare-hero-cat.png";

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
    useEffect(() => {
        apiFetch("/api/articles/categories").then(setCategories).catch(() => setCategories([]));
        apiFetch("/api/articles?page=1&pageSize=3").then(data => setArticles(data.articles || [])).catch(() => setArticles([]));
    }, []);
    const orderedCategories = [...categories].sort((first, second) =>
        categoryOrder.indexOf(first.slug) - categoryOrder.indexOf(second.slug));

    return <main className="home-page">
        <section className="home-hero-section bg-[#f2eee4] px-5 py-10 text-[#173e32] md:py-16">
            <div className="home-hero-panel mx-auto grid max-w-6xl items-center gap-8 overflow-hidden rounded-[2rem] bg-[#e5e9d9] md:grid-cols-2">
                <div className="px-7 py-10 md:px-12 md:py-14">
                    <p className="mb-4 text-sm font-bold tracking-[.18em] text-emerald-800">A COMMUNITY FOR INDIA’S INDIE CATS</p>
                    <h1 className="mb-5 max-w-xl text-4xl font-bold leading-tight md:text-6xl">Better care for India’s Indie cats.</h1>
                    <p className="mb-8 max-w-lg text-lg leading-relaxed text-slate-700">Thoughtful stories, shared experience and practical everyday ideas from people who care for cats across India.</p>
                    <Link to="/articles" className="inline-block rounded-full bg-emerald-800 px-6 py-3 font-semibold text-white hover:bg-emerald-900">Explore the community</Link>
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
                {orderedCategories.map(category => <Link key={category.categoryId} to={`/articles?category=${encodeURIComponent(category.slug)}`} className="group rounded-2xl border border-emerald-100 bg-white p-6 transition hover:-translate-y-1 hover:border-emerald-300 hover:shadow-lg">
                    <h3 className="mb-2 text-xl font-bold text-slate-900 group-hover:text-emerald-800">{category.name}</h3>
                    <p className="leading-relaxed text-slate-600">{category.description}</p>
                    <span className="mt-5 inline-block text-sm font-semibold text-emerald-800">Explore topic →</span>
                </Link>)}
            </div>
        </section>

        <section className="home-community-section bg-[#f5f2e9] px-5 py-14 md:py-18">
            <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[.85fr_1.15fr] md:items-center">
                <div><p className="mb-2 text-sm font-bold uppercase tracking-widest text-emerald-700">Made for our community</p><h2 className="mb-4 text-3xl font-bold text-slate-900">Every cat has a story. Every caregiver has something to share.</h2><p className="leading-relaxed text-slate-600">CatCare brings together cat parents, rescuers and community caregivers to exchange thoughtful, experience-led knowledge—while leaving individual care decisions to you and your veterinarian.</p></div>
                <div><h3 className="mb-4 text-xl font-bold text-slate-900">Latest stories</h3>{articles.length ? <div className="grid gap-3">{articles.map(article => <Link key={article.articleId} to={`/articles/${article.slug}`} className="rounded-xl border border-slate-200 bg-white p-4 hover:border-emerald-300"><span className="text-sm font-semibold text-emerald-700">{article.categoryName}</span><span className="mt-1 block text-lg font-bold text-slate-900">{article.title}</span><span className="mt-1 block text-sm text-slate-600">{article.summary}</span></Link>)}</div> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-slate-600">Community stories are on their way.</p>}</div>
            </div>
        </section>
    </main>;
}
