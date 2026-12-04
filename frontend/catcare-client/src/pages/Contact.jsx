import { useEffect } from "react";
import { setSeo } from "../seo";

export default function Contact() {
    useEffect(() => setSeo({ title: "Contact MewsPaper", description: "Contact MewsPaper about the publication and its editorial work.", path: "/contact" }), []);
    return <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-12">
        <p className="mb-3 text-sm font-bold uppercase tracking-widest text-emerald-700">Contact</p>
        <h1 className="mb-5 text-3xl font-bold text-slate-900 sm:text-4xl">Get in touch</h1>
        <p className="text-lg leading-relaxed text-slate-600">Questions, feedback, article ideas, or collaboration enquiries are always welcome. We’d love to hear from you.</p>
        <section className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-7" aria-label="Email MewsPaper">
            <h2 className="text-xl font-semibold text-slate-900">Email MewsPaper</h2>
            <p className="mt-2 text-slate-600">We’ll be glad to hear what’s on your mind.</p>
            <a className="mt-4 inline-flex min-h-11 max-w-full items-center rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white underline-offset-4 hover:bg-emerald-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800" href="mailto:hello.mewspaper@gmail.com">hello.mewspaper@gmail.com</a>
        </section>
    </main>;
}
