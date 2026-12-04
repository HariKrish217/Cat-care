import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import RichTextEditor from "../components/LazyRichTextEditor";
import { apiFetch, jsonBody } from "../api";
import ArticleReferencesEditor from "../components/ArticleReferencesEditor";
import ArticleImageField from "../components/ArticleImageField";

export default function EditArticle({ administratorMode = false }) {
    const { articleId } = useParams();
    const [search] = useSearchParams();
    const navigate = useNavigate();
    const [revisionId, setRevisionId] = useState(search.get("revisionId"));
    const [form, setForm] = useState({ title: "", summary: "", contentMarkdown: "", contentJson: null, featuredImagePath: "", featuredImageAlt: "", featuredImageCaption: "", featuredImageCredit: "", contributorName: "", contributorBackground: "", contributorEmail: "", contributorBio: "", references: [] });
    const submissionsPath = administratorMode ? "/admin/articles" : "/author";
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
                setForm({ title: revision.title, summary: revision.summary, contentMarkdown: revision.contentMarkdown, contentJson: revision.contentJson || null, featuredImagePath: revision.featuredImagePath || "", featuredImageAlt: revision.featuredImageAlt || "", featuredImageCaption: revision.featuredImageCaption || "", featuredImageCredit: revision.featuredImageCredit || "", contributorName: revision.contributorName || "", contributorBackground: revision.contributorBackground || "", contributorEmail: revision.contributorEmail || "", contributorBio: revision.contributorBio || "", references: revision.references || [] });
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
            setForm({ title: revision.title, summary: revision.summary, contentMarkdown: revision.contentMarkdown, contentJson: revision.contentJson || null, featuredImagePath: revision.featuredImagePath || "", featuredImageAlt: revision.featuredImageAlt || "", featuredImageCaption: revision.featuredImageCaption || "", featuredImageCredit: revision.featuredImageCredit || "", contributorName: revision.contributorName || "", contributorBackground: revision.contributorBackground || "", contributorEmail: revision.contributorEmail || "", contributorBio: revision.contributorBio || "", references: revision.references || [] });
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
            navigate(submissionsPath);
        } catch (err) { setError(err.message); }
        finally { setSaving(false); }
    }

    if (loading) return <main className="mx-auto max-w-4xl px-4 py-6 sm:p-6">Loading revision…</main>;
    return <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:p-6">
        <Link to={submissionsPath} className="text-emerald-700 hover:underline">← {administratorMode ? "Article submissions" : "Author dashboard"}</Link>
        <h1 className="my-5 text-3xl font-bold">{administratorMode ? "Edit article submission" : "Edit article revision"}</h1>
        {error && <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-red-700">{error}</p>}
        {canCreateRevision ? <section className="rounded-xl border bg-white p-4 sm:p-6"><p className="mb-4 text-slate-600">Create a new draft based on the current public revision or rejected submission.</p><button disabled={saving} onClick={createRevision}>{saving ? "Starting…" : "Start a new revision"}</button></section> : revisionId ? <form onSubmit={save} className="space-y-5 rounded-xl bg-white p-4 shadow sm:p-6">
            <section className="space-y-4">
                <h2 className="text-xl font-semibold">Contributor details</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block font-medium">Contributor name (leave blank to keep current)<input className="mt-1 min-h-11 w-full rounded border p-3" maxLength={160} value={form.contributorName} onChange={e => setForm({ ...form, contributorName: e.target.value })} /></label>
                    <label className="block font-medium">Professional background or credentials (optional)<input className="mt-1 min-h-11 w-full rounded border p-3" maxLength={300} value={form.contributorBackground} onChange={e => setForm({ ...form, contributorBackground: e.target.value })} /></label>
                    <label className="block font-medium sm:col-span-2">Contributor email (private; never published)<input className="mt-1 min-h-11 w-full rounded border p-3" type="email" maxLength={320} value={form.contributorEmail} onChange={e => setForm({ ...form, contributorEmail: e.target.value })} /></label>
                    <label className="block font-medium sm:col-span-2">Short author biography (optional)<textarea className="mt-1 w-full rounded border p-3" rows={3} maxLength={1000} value={form.contributorBio} onChange={e => setForm({ ...form, contributorBio: e.target.value })} /></label>
                </div>
            </section>
            <label className="block font-medium">Title<input className="mt-1 w-full rounded border p-3" required minLength={5} maxLength={200} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
            <label className="block font-medium">Summary<textarea className="mt-1 w-full rounded border p-3" required minLength={10} maxLength={500} rows={3} value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} /></label>
            <ArticleImageField image={{ path: form.featuredImagePath, alt: form.featuredImageAlt, caption: form.featuredImageCaption, credit: form.featuredImageCredit }} onChange={update => setForm(previous => {
                const image = typeof update === "function" ? update({ path: previous.featuredImagePath, alt: previous.featuredImageAlt, caption: previous.featuredImageCaption, credit: previous.featuredImageCredit }) : update;
                return { ...previous, featuredImagePath: image.path, featuredImageAlt: image.alt, featuredImageCaption: image.caption, featuredImageCredit: image.credit };
            })} />
            <ArticleReferencesEditor references={form.references} onChange={references => setForm(previous => ({ ...previous, references }))} />
            <RichTextEditor contentJson={form.contentJson} contentMarkdown={form.contentMarkdown} onChange={contentJson => setForm(previous => ({ ...previous, contentJson }))} />
            <div className="flex flex-wrap justify-end gap-3">
                <button type="button" onClick={() => navigate(submissionsPath)} disabled={saving}>Cancel</button>
                <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save draft"}</button>
                <button type="button" onClick={() => save(undefined, true)} disabled={saving}>{saving ? "Submitting…" : "Save and submit for review"}</button>
            </div>
        </form> : <p className="rounded bg-amber-50 p-4 text-amber-800">This revision is currently under review and cannot be edited.</p>}
    </main>;
}
