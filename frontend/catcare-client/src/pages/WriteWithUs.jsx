import { useEffect } from "react";
import { setSeo } from "../seo";

export default function WriteWithUs() {
    useEffect(() => setSeo({
        title: "Write with us | MewsPaper",
        description: "Share cat-care knowledge and experiences with MewsPaper.",
        path: "/write-with-us"
    }), []);

    return <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="mb-3 text-sm font-bold uppercase tracking-widest text-emerald-700">Write with us</p>
        <h1 className="mb-6 text-4xl font-bold text-slate-900">Good ideas and valuable experiences can come from anywhere.</h1>
        <div className="markdown-content space-y-5 text-lg">
            <p>We welcome veterinarians, animal welfare professionals, rescuers, volunteers, experienced cat caregivers, and anyone with useful knowledge or experiences to share.</p>
            <p>If you would like to write about cats, contribute an article, or share a perspective, we would love to hear from you. Contributions are reviewed and discussed with their authors before publication.</p>
            <p>We aim to distinguish personal experiences from veterinary guidance and encourage readers to consult qualified veterinary professionals for individual medical concerns.</p>
        </div>
    </main>;
}
