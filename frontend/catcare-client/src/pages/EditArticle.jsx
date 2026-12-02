import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import MarkdownEditor from "../components/MarkdownEditor";
import { apiFetch, jsonBody } from "../api";

export default function EditArticle() {
    const { articleId } = useParams();
    const [search] = useSearchParams();
    const navigate = useNavigate();
    const [revisionId, setRevisionId] = useState(search.get("revisionId"));
    const [form, setForm] = useState({ title: "", summary: "", contentMarkdown: "", featuredImagePath: "" });
    const [canCreateRevision, setCanCreateRevision] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        async function load() {
            try {
                const history = await apiFetch(`/api/articles/${articleId}/revisions`);
                const targetId = revisionId || history.revisions.find(item => ["Draft", "ChangesRequested"].includes(item.status))?.revisionId;
                if (!targetId) {
                    const latest = history.revisions[0];
                    if (active) setCanCreateRevision(["Approved", "Rejected"].includes(latest?.status));
                    return;
                }
                const revision = await apiFetch(`/api/articles/${articleId}/revisions/${targetId}`);
                if (!active) return;
                setRevisionId(String(targetId));
                setForm({ title: revision.title, summary: revision.summary, contentMarkdown: revision.contentMarkdown, featuredImagePath: revision.featuredImagePath || "" });
            } catch (err) { if (active) setError(err.message); }
            finally { if (active) setLoading(false); }
        }
        load();
        return () => { active = false; };
    }, [articleId, revisionId]);

    async function createRevision() {
        setSaving(true); setError("");
        try {
            const created = await apiFetch(`/api/articles/${articleId}/revisions`, { method: "POST" });
            const revision = await apiFetch(`/api/articles/${articleId}/revisions/${created.revisionId}`);
            setRevisionId(String(created.revisionId));
            setForm({ title: revision.title, summary: revision.summary, contentMarkdown: revision.contentMarkdown, featuredImagePath: revision.featuredImagePath || "" });
            setCanCreateRevision(false);
        } catch (err) { setError(err.message); }
        finally { setSaving(false); }
    }

    async function save(event, submit = false) {
        event?.preventDefault();
        setSaving(true); setError("");
        try {
            await apiFetch(`/api/articles/${articleId}/revisions/${revisionId}`, { method: "PUT", body: jsonBody(form) });
            if (submit) await apiFetch(`/api/articles/${articleId}/submit`, { method: "POST" });
            navigate("/author");
        } catch (err) { setError(err.message); }
        finally { setSaving(false); }
    }

    if (loading) return <main className="mx-auto max-w-4xl p-6">Loading revision…</main>;
    return <main className="mx-auto max-w-4xl p-6">
        <Link to="/author" className="text-emerald-700 hover:underline">← Author dashboard</Link>
        <h1 className="my-5 text-3xl font-bold">Edit article revision</h1>
        {error && <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-red-700">{error}</p>}
        {canCreateRevision ? <section className="rounded-xl border bg-white p-6"><p className="mb-4 text-slate-600">Create a new draft based on the current public revision or rejected submission.</p><button disabled={saving} onClick={createRevision}>{saving ? "Starting…" : "Start a new revision"}</button></section> : revisionId ? <form onSubmit={save} className="space-y-5 rounded-xl bg-white p-6 shadow">
            <label className="block font-medium">Title<input className="mt-1 w-full rounded border p-3" required minLength={5} maxLength={200} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
            <label className="block font-medium">Summary<textarea className="mt-1 w-full rounded border p-3" required minLength={10} maxLength={500} rows={3} value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} /></label>
            <label className="block font-medium">Featured image URL (optional)<input className="mt-1 w-full rounded border p-3" type="url" value={form.featuredImagePath} onChange={e => setForm({ ...form, featuredImagePath: e.target.value })} /></label>
            <MarkdownEditor value={form.contentMarkdown} onChange={contentMarkdown => setForm({ ...form, contentMarkdown })} />
            <div className="flex flex-wrap justify-end gap-3">
                <button type="button" onClick={() => navigate("/author")} disabled={saving}>Cancel</button>
                <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save draft"}</button>
                <button type="button" onClick={() => save(undefined, true)} disabled={saving}>{saving ? "Submitting…" : "Save and submit for review"}</button>
            </div>
        </form> : <p className="rounded bg-amber-50 p-4 text-amber-800">This revision is currently under review and cannot be edited.</p>}
    </main>;
}
