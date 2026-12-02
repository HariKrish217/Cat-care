
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import RichTextEditor from "../components/LazyRichTextEditor";
import { apiFetch, jsonBody } from "../api";

export default function CreateArticle() {
    const navigate = useNavigate();

    const [categories, setCategories] = useState([]);

    const [formData, setFormData] = useState({
        title: "",
        summary: "",
        categoryId: "",
        contentJson: ""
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
            navigate("/author");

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
                    Create Article
                </h1>

                <p className="text-gray-600 mt-2">
                    Share useful knowledge and advice with the CatCare community.
                </p>
            </div>

            <form
                onSubmit={handleSubmit}
                className="space-y-6 rounded-lg bg-white p-4 shadow sm:p-6"
            >

                <div>
                    <label className="block font-medium mb-2">
                        Article Title
                    </label>

                    <input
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
                    <label className="block font-medium mb-2">
                        Summary
                    </label>

                    <textarea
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
                    <label className="block font-medium mb-2">
                        Category
                    </label>

                    <select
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

                <div>
                    <label className="block font-medium mb-2">
                        Article Content
                    </label>

                    <RichTextEditor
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

                {error && (
                    <div className="bg-red-100 text-red-700 p-3 rounded-lg">
                        {error}
                    </div>
                )}

                <div className="flex justify-end gap-3">

                    <button
                        type="button"
                        onClick={() => navigate("/author")}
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
