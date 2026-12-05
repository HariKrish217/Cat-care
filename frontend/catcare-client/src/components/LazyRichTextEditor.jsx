import { lazy, Suspense } from "react";

const RichTextEditor = lazy(() => import("./RichTextEditor.jsx"));

export default function LazyRichTextEditor(props) {
    return <Suspense fallback={<div className="min-h-48 rounded-lg border p-4 text-slate-500">Loading editor…</div>}>
        <RichTextEditor {...props} />
    </Suspense>;
}
