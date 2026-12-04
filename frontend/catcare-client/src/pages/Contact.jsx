import { useEffect } from "react";
import { setSeo } from "../seo";

export default function Contact() {
    useEffect(() => setSeo({ title: "Contact MewsPaper", description: "Contact MewsPaper about the publication and its editorial work.", path: "/contact" }), []);
    return <main className="mx-auto max-w-3xl px-5 py-12"><p className="mb-3 text-sm font-bold uppercase tracking-widest text-emerald-700">Contact</p><h1 className="mb-6 text-4xl font-bold text-slate-900">Get in touch</h1><p className="text-lg leading-relaxed text-slate-600">Contact details for MewsPaper will be published here once the publication’s contact channel is confirmed.</p><p className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50 p-5 text-slate-700">For now, please configure the publication contact address in this page before publishing the site.</p></main>;
}
