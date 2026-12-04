import { useEffect } from "react";
import { setSeo } from "../seo";

export default function WriteWithUs() {
    useEffect(() => setSeo({
        title: "Write with us | MewsPaper",
        description: "Share cat-care knowledge and experiences with MewsPaper.",
        path: "/write-with-us"
    }), []);

    return <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-12">
        <p className="mb-3 text-sm font-bold uppercase tracking-widest text-emerald-700">Write with us</p>
        <h1 className="mb-5 text-3xl font-bold text-slate-900 sm:text-4xl">Good ideas and valuable experiences can come from anywhere.</h1>
        <div className="markdown-content space-y-5 text-lg">
            <p>We welcome veterinarians, animal welfare professionals, rescuers, volunteers, experienced cat caregivers, and anyone with useful knowledge or experiences to share.</p>
            <p>If you would like to write about cats, contribute an article, or share a perspective, we would love to hear from you. Ideas and contributions are reviewed with their authors; getting in touch does not guarantee publication.</p>
            <p>We aim to distinguish personal experiences from veterinary guidance and encourage readers to consult qualified veterinary professionals for individual medical concerns.</p>
        </div>
        <section className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-7" aria-label="Contribution enquiries">
            <h2 className="text-xl font-semibold text-slate-900">Share your idea</h2>
            <p className="mt-2 text-slate-600">Tell us a little about the topic or experience you’d like to share.</p>
            <a className="mt-4 inline-flex min-h-11 max-w-full items-center rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white underline-offset-4 hover:bg-emerald-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800" href="mailto:hello.mewspaper@gmail.com?subject=Contribution%20idea">Send us your contribution idea</a>
            <p className="mt-3 break-all text-sm text-slate-600">hello.mewspaper@gmail.com</p>
        </section>
    </main>;
}
