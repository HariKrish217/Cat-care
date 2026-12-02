
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import MarkdownEditor from "../components/MarkdownEditor";

const API_URL = "http://localhost:5193";

export default function CreateArticle() {
    const navigate = useNavigate();

    const [categories, setCategories] = useState([]);

    const [formData, setFormData] = useState({
        title: "",
        summary: "",
        categoryId: "",
        contentMarkdown: ""
    });

    const [loadingCategories, setLoadingCategories] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        async function fetchCategories() {
            try {
                const response = await fetch(
                    `${API_URL}/api/articles/categories`
                );

                if (!response.ok) {
                    throw new Error("Unable to load categories.");
                }

                const data = await response.json();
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
            const response = await fetch(
                `${API_URL}/api/articles`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        ...formData,
                        categoryId: Number(formData.categoryId)
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to create article."
                );
            }

            navigate("/author");

        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="max-w-4xl mx-auto p-6">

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
                className="bg-white shadow rounded-lg p-6 space-y-6"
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
                        Article Content (Markdown)
                    </label>

                    <MarkdownEditor
                        value={formData.contentMarkdown}
                        onChange={(value) =>
                            setFormData(previous => ({
                                ...previous,
                                contentMarkdown: value
                            }))
                        }
                    />

                    <p className="text-gray-500 text-sm mt-2">
                        You can use Markdown syntax for headings, lists,
                        links and emphasis.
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
                        className="px-5 py-2 border rounded-lg"
                        disabled={saving}
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={saving || loadingCategories || categories.length === 0}
                        className="px-5 py-2 bg-blue-600 text-white rounded-lg
                            hover:bg-blue-700 disabled:opacity-50"
                    >
                        {saving ? "Saving..." : "Save Draft"}
                    </button>

                </div>

            </form>
        </div>
    );
}
