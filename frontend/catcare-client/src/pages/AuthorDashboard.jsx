
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";
const API_URL = "http://localhost:5193";

function getStatusLabel(article) {
    const revisionStatus = article.revisionStatus;

    if (revisionStatus === 2 || revisionStatus === "PendingReview") {
        return "Under Review";
    }

    if (revisionStatus === 3 || revisionStatus === "ChangesRequested") {
        return "Changes Requested";
    }

    if (revisionStatus === 4 || revisionStatus === "Rejected") {
        return "Rejected";
    }

    if (article.articleStatus === 2 ||
        article.articleStatus === "Published") {
        return "Published";
    }

    return "Draft";
}

function StatusBadge({ status }) {
    const colors = {
        "Published": "bg-green-100 text-green-800",
        "Under Review": "bg-blue-100 text-blue-800",
        "Changes Requested": "bg-orange-100 text-orange-800",
        "Rejected": "bg-red-100 text-red-800",
        "Draft": "bg-gray-100 text-gray-700"
    };

    return (
        <span className={`px-3 py-1 rounded-full text-sm ${colors[status]}`}>
            {status}
        </span>
    );
}

export default function AuthorDashboard() {
    const { user } = useAuth();

    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function fetchArticles() {
            try {
                const response = await fetch(
                    `${API_URL}/api/articles/mine`,
                    {
                        credentials: "include"
                    }
                );

                if (!response.ok) {
                    throw new Error("Unable to load your articles.");
                }

                const data = await response.json();
                setArticles(data.articles);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        fetchArticles();
    }, []);

    const publishedCount = articles.filter(
        article => getStatusLabel(article) === "Published"
    ).length;

    const draftCount = articles.filter(
        article => getStatusLabel(article) === "Draft"
    ).length;

    const reviewCount = articles.filter(
        article => getStatusLabel(article) === "Under Review"
    ).length;

    if (loading) {
        return <p className="p-6">Loading your articles...</p>;
    }

    if (error) {
        return <p className="p-6 text-red-600">{error}</p>;
    }

    return (
        <div className="max-w-6xl mx-auto p-6">

            <div className="mb-8">
                <h1 className="text-3xl font-bold">
                    Author Dashboard
                </h1>

                <p className="text-gray-600 mt-2">
                    Welcome back, {user?.displayName}.
                    Manage your articles and submissions here.
                </p>
            </div>

            {/* Statistics */}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">

                <div className="bg-white shadow rounded-lg p-5">
                    <p className="text-gray-500">Total Articles</p>
                    <h2 className="text-3xl font-bold">
                        {articles.length}
                    </h2>
                </div>

                <div className="bg-white shadow rounded-lg p-5">
                    <p className="text-gray-500">Published</p>
                    <h2 className="text-3xl font-bold text-green-600">
                        {publishedCount}
                    </h2>
                </div>

                <div className="bg-white shadow rounded-lg p-5">
                    <p className="text-gray-500">Drafts</p>
                    <h2 className="text-3xl font-bold">
                        {draftCount}
                    </h2>
                </div>

            </div>

            <div className="flex justify-between items-center mb-5">
                <h2 className="text-xl font-semibold">
                    My Articles
                </h2>

                <Link
                    to="/author/create"
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg
            hover:bg-blue-700"
                >
                    + Create Article
                </Link>
            </div>

            {/* Article list */}

            {articles.length === 0 ? (
                <div className="bg-white shadow rounded-lg p-8 text-center">
                    <p className="text-gray-600">
                        You haven't created any articles yet.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {articles.map(article => {
                        const status = getStatusLabel(article);

                        return (
                            <div
                                key={article.articleId}
                                className="bg-white shadow rounded-lg p-5"
                            >
                                <div className="flex flex-col md:flex-row
                                    md:justify-between md:items-center gap-3">

                                    <div>
                                        <h3 className="text-lg font-semibold">
                                            {article.title}
                                        </h3>

                                        <p className="text-gray-500 text-sm mt-1">
                                            {article.categoryName}
                                        </p>

                                        <p className="text-gray-600 mt-2">
                                            {article.summary}
                                        </p>

                                        <p className="text-gray-400 text-xs mt-3">
                                            Revision {article.revisionNumber ?? 1}
                                        </p>
                                    </div>

                                    <StatusBadge status={status} />

                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

        </div>
    );
}
