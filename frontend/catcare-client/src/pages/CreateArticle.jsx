
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import RichTextEditor from "../components/LazyRichTextEditor";
import { apiFetch, jsonBody } from "../api";
import ArticleReferencesEditor from "../components/ArticleReferencesEditor";
import ArticleImageField from "../components/ArticleImageField";

export default function CreateArticle({ administratorMode = false }) {
    const navigate = useNavigate();

    const [categories, setCategories] = useState([]);

    const [formData, setFormData] = useState({
        title: "",
        summary: "",
        categoryId: "",
        contentJson: "",
        featuredImagePath: "",
        featuredImageAlt: "",
        featuredImageCaption: "",
        featuredImageCredit: "",
        contributorName: "",
        contributorBackground: "",
        contributorEmail: "",
        contributorBio: "",
        references: []
    });

    const [loadingCategories, setLoadingCategories] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        async function fetchCategories() {
            try {
                const data = await apiFetch("/api/articles/categories");
                setCategories(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoadingCategories(false);
            }
        }

        fetchCategories();
    }, []);

    function handleChange(event) {
        const { name, value } = event.target;

        setFormData(previous => ({
            ...previous,
            [name]: value
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSaving(true);

        try {
            await apiFetch("/api/articles", {
                    method: "POST",
                    body: jsonBody({
                        ...formData,
                        categoryId: Number(formData.categoryId)
                    })
            });
            navigate(administratorMode ? "/admin/articles" : "/author");

        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:p-6">

            <div className="mb-8">
                <h1 className="text-3xl font-bold">
                    {administratorMode ? "Create article submission" : "Create Article"}
                </h1>

                <p className="text-gray-600 mt-2">
                    {administratorMode ? "Enter a contribution received by email. It will remain a draft until you submit it for editorial review." : "Share useful knowledge and advice with the CatCare community."}
                </p>
            </div>

            <form
                onSubmit={handleSubmit}
                className="space-y-6 rounded-lg bg-white p-4 shadow sm:p-6"
            >

                <div>
                    <h2 className="mb-3 text-xl font-semibold">Contributor details</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block font-medium">Contributor name
                            <input name="contributorName" value={formData.contributorName} onChange={handleChange} required maxLength={160} className="mt-1 min-h-11 w-full rounded-lg border p-3" autoComplete="off" />
                        </label>
                        <label className="block font-medium">Professional background or credentials (optional)
                            <input name="contributorBackground" value={formData.contributorBackground} onChange={handleChange} maxLength={300} className="mt-1 min-h-11 w-full rounded-lg border p-3" placeholder="Enter only details provided by the contributor" />
                        </label>
                        <label className="block font-medium sm:col-span-2">Contributor email (private; never published)
                            <input name="contributorEmail" type="email" value={formData.contributorEmail} onChange={handleChange} maxLength={320} className="mt-1 min-h-11 w-full rounded-lg border p-3" autoComplete="off" />
                        </label>
                        <label className="block font-medium sm:col-span-2">Short author biography (optional)
                            <textarea name="contributorBio" value={formData.contributorBio} onChange={handleChange} maxLength={1000} rows={3} className="mt-1 w-full rounded-lg border p-3" />
                        </label>
                    </div>
                </div>

                <div>
                    <label htmlFor="article-title" className="block font-medium mb-2">Article Title</label>

                    <input
                        id="article-title"
                        type="text"
                        name="title"
                        value={formData.title}
                        onChange={handleChange}
                        minLength={5}
                        maxLength={200}
                        required
                        className="w-full border rounded-lg p-3"
                        placeholder="Enter your article title"
                    />
                </div>

                <div>
                    <label htmlFor="article-summary" className="block font-medium mb-2">Summary</label>

                    <textarea
                        id="article-summary"
                        name="summary"
                        value={formData.summary}
                        onChange={handleChange}
                        minLength={10}
                        maxLength={500}
                        required
                        rows={3}
                        className="w-full border rounded-lg p-3"
                        placeholder="Write a short description of your article"
                    />
                </div>

                <div>
                    <label htmlFor="article-category" className="block font-medium mb-2">Category</label>

                    <select
                        id="article-category"
                        name="categoryId"
                        value={formData.categoryId}
                        onChange={handleChange}
                        required
                        disabled={loadingCategories}
                        className="w-full border rounded-lg p-3"
                    >
                        <option value="">
                            {loadingCategories
                                ? "Loading categories..."
                                : "Select a category"}
                        </option>

                        {categories.map(category => (
                            <option
                                key={category.categoryId}
                                value={category.categoryId}
                            >
                                {category.name}
                            </option>
                        ))}
                    </select>
                </div>

                <ArticleImageField image={{ path: formData.featuredImagePath, alt: formData.featuredImageAlt, caption: formData.featuredImageCaption, credit: formData.featuredImageCredit }} onChange={update => setFormData(previous => {
                    const image = typeof update === "function" ? update({ path: previous.featuredImagePath, alt: previous.featuredImageAlt, caption: previous.featuredImageCaption, credit: previous.featuredImageCredit }) : update;
                    return { ...previous, featuredImagePath: image.path, featuredImageAlt: image.alt, featuredImageCaption: image.caption, featuredImageCredit: image.credit };
                })} />

                <div>
                    <p id="article-content-label" className="mb-2 block font-medium">Article Content</p>

                    <RichTextEditor
                        ariaLabel="Article content editor"
                        contentJson={formData.contentJson}
                        onChange={(value) =>
                            setFormData(previous => ({
                                ...previous,
                                contentJson: value
                            }))
                        }
                    />

                    <p className="text-gray-500 text-sm mt-2">
                        Share clear, practical experiences. Avoid presenting personal experiences as universal veterinary advice.
                    </p>
                </div>

                <ArticleReferencesEditor references={formData.references} onChange={references => setFormData(previous => ({ ...previous, references }))} />

                {error && (
                    <div className="bg-red-100 text-red-700 p-3 rounded-lg">
                        {error}
                    </div>
                )}

                <div className="flex justify-end gap-3">

                    <button
                        type="button"
                        onClick={() => navigate(administratorMode ? "/admin/articles" : "/author")}
                        className="min-h-11 border px-5 py-2"
                        disabled={saving}
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={saving || loadingCategories || categories.length === 0}
                        className="min-h-11 rounded-lg bg-emerald-700 px-5 py-2 text-white
                            hover:bg-emerald-800 disabled:opacity-50"
                    >
                        {saving ? "Saving..." : "Save Draft"}
                    </button>

                </div>

            </form>
        </div>
    );
}
