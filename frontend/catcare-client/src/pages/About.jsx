import { useEffect } from "react";
import { setSeo } from "../seo";

export default function About() {
    useEffect(() => setSeo({ title: "About MewsPaper", description: "Articles, knowledge, and experiences inspired by a love for cats and a desire to understand them better.", path: "/about" }), []);
    return <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="mb-3 text-sm font-bold uppercase tracking-widest text-emerald-700">About MewsPaper</p>
        <h1 className="mb-6 text-4xl font-bold text-slate-900">A better world for every cat.</h1>
        <div className="markdown-content space-y-5 text-lg">
            <p>MewsPaper is a place for sharing articles, knowledge, and experiences inspired by a love for cats and a desire to understand them better.</p>
            <p>We write about cat care, behaviour, health, nutrition, welfare, and the everyday experiences of living with cats. Our initial focus is on Indian Indie cats, including rescued and community cats.</p>
            <p>MewsPaper is a space to share experiences, explore ideas, learn from one another, and make useful information about cats more accessible. Some of our articles come from personal experiences and observations, while others draw on research, professional knowledge, and contributions from people who work with or care for cats.</p>

            <h2>Our approach</h2>
            <p>We're still learning, and we don't claim to have all the answers.</p>
            <p>We believe that sharing experiences, asking questions, and learning from reliable sources can help us become better caregivers and advocates for cats.</p>
            <p>We aim to be thoughtful and responsible about the information we share. We distinguish personal opinions and experiences from veterinary guidance, and encourage readers to consult qualified veterinary professionals for individual medical concerns.</p>

            <h2>Write with us</h2>
            <p>Good ideas and valuable experiences can come from anywhere.</p>
            <p>We welcome veterinarians, animal welfare professionals, rescuers, volunteers, experienced cat caregivers, and anyone with useful knowledge or experiences to share.</p>
            <p>If you'd like to write about cats, contribute an article, or share a perspective, we'd love to hear from you. Contributions are reviewed and discussed with their authors before they are shared on MewsPaper.</p>

            <p><strong>Together, we can help make the world a little better for cats.</strong></p>
        </div>
    </main>;
}
