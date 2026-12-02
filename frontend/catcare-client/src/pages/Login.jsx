
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function Login() {
    const { login, user, authLoading } = useAuth();
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        email: "",
        password: "",
        rememberMe: false
    });

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    function handleChange(event) {
        const { name, value, type, checked } = event.target;

        setFormData(previous => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setLoading(true);

        try {
            const loggedInUser = await login(formData);

            if (loggedInUser.roles?.includes("Administrator")) {
                navigate("/admin");
            } else {
                navigate("/author");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    if (authLoading) {
        return <main className="mx-auto max-w-md p-8">Checking authentication…</main>;
    }

    if (user) {
        return <main className="mx-auto max-w-md p-8">You are already logged in.</main>;
    }

    return (
        <main className="mx-auto max-w-md px-5 py-12">
            <h1 className="mb-2 text-3xl font-bold">Welcome back</h1>

            <form onSubmit={handleSubmit} className="mt-6 rounded-xl border bg-white p-6 shadow-sm">
                <input
                    type="email"
                    name="email"
                    placeholder="Email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="w-full rounded-lg border p-3"
                />

                <input
                    type="password"
                    name="password"
                    placeholder="Password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    className="w-full rounded-lg border p-3"
                />

                <label>
                    <input
                        type="checkbox"
                        name="rememberMe"
                        checked={formData.rememberMe}
                        onChange={handleChange}
                    />
                    Remember me
                </label>

                <button type="submit" disabled={loading}>
                    {loading ? "Logging in..." : "Login"}
                </button>
            </form>

            {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}

            <p className="mt-5 text-sm text-slate-600">
                Don't have an account? <Link to="/register">Register</Link>
            </p>
        </main>
    );
}

export default Login;
