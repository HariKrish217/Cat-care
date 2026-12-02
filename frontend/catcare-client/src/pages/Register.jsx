
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch, jsonBody } from "../api";

function Register() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        displayName: "",
        email: "",
        password: "",
        confirmPassword: ""
    });

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);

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
        setSuccess("");

        if (formData.password !== formData.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            await apiFetch("/api/auth/register", {
                method: "POST",
                body: jsonBody(formData)
            });

            setSuccess("Account created successfully!");

            setTimeout(() => {
                navigate("/login");
            }, 1500);

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="mx-auto max-w-md px-5 py-12">
            <h1 className="mb-2 text-3xl font-bold">Create your CatCare account</h1>
            <p className="text-slate-600">Join our cat-care community.</p>

            <form onSubmit={handleSubmit} className="mt-6 rounded-xl border bg-white p-6 shadow-sm">
                <input
                    type="text"
                    name="displayName"
                    placeholder="Display name"
                    value={formData.displayName}
                    onChange={handleChange}
                    required
                    className="w-full rounded-lg border p-3"
                />

                <input
                    type="email"
                    name="email"
                    placeholder="Email address"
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
                    minLength={8}
                    required
                    className="w-full rounded-lg border p-3"
                />

                <input
                    type="password"
                    name="confirmPassword"
                    placeholder="Confirm password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                    className="w-full rounded-lg border p-3"
                />

                <button type="submit" disabled={loading}>
                    {loading ? "Creating account..." : "Register"}
                </button>
            </form>

            {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
            {success && <p className="mt-4 text-emerald-700">{success}</p>}

            <p className="mt-5 text-sm text-slate-600">
                Already have an account? <Link to="/login">Login</Link>
            </p>
        </main>
    );
}

export default Register;
