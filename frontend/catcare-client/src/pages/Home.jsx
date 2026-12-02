
import { Link } from "react-router-dom";

function Home() {
    return (
        <main>
            <section className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-700 px-6 py-24 text-white md:py-36">
                <div className="mx-auto max-w-6xl">
                    <p className="mb-4 text-sm font-bold tracking-[.2em] text-emerald-200">WELCOME TO CATCARE</p>
                    <h1 className="mb-5 max-w-3xl text-5xl font-bold leading-tight text-white md:text-7xl">Better knowledge.<br />Happier cats.</h1>
                    <p className="mb-8 max-w-xl text-lg text-emerald-50">Explore practical guides, articles and insights to help you give your cats the care they deserve.</p>
                    <Link to="/articles" className="inline-block rounded-lg bg-white px-5 py-3 font-semibold text-emerald-900 hover:bg-emerald-50">Explore Articles</Link>
                </div>
            </section>
            <section className="mx-auto max-w-6xl px-5 py-16 text-center">
                <h2 className="mb-3 text-3xl font-bold text-slate-900">Everything about better cat care</h2>
                <p className="mx-auto max-w-2xl text-slate-600">Learn about nutrition, health, behaviour and everyday cat care from our community.</p>
            </section>
        </main>
    );
}

export default Home;
