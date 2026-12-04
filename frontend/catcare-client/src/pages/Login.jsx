
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function Login({ adminOnly = false }) {
    const { login, user, authLoading, authCheckedPath, checkAuthentication } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        if (authCheckedPath !== location.pathname) {
            void checkAuthentication(location.pathname);
        }
    }, [authCheckedPath, checkAuthentication, location.pathname]);

    useEffect(() => {
        if (!user || authLoading || authCheckedPath !== location.pathname) return;
        if (adminOnly && !user.roles?.includes("Administrator")) {
            navigate("/unauthorized", { replace: true });
        } else {
            navigate(user.roles?.includes("Administrator") ? "/admin" : "/author", { replace: true });
        }
    }, [adminOnly, authCheckedPath, authLoading, location.pathname, navigate, user]);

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

            if (adminOnly && !loggedInUser.roles?.includes("Administrator")) {
                navigate("/unauthorized", { replace: true });
            } else if (loggedInUser.roles?.includes("Administrator")) {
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

    if (authLoading || authCheckedPath !== location.pathname) {
        return <main className="mx-auto w-full max-w-md px-4 py-8 sm:px-5 sm:py-12">Checking authentication…</main>;
    }

    if (user) return <main className="mx-auto w-full max-w-md px-4 py-8 sm:px-5 sm:py-12">Redirecting…</main>;

    return (
        <main className="mx-auto w-full max-w-md px-4 py-8 sm:px-5 sm:py-12">
            <h1 className="mb-2 text-3xl font-bold">{adminOnly ? "Administrator sign in" : "Welcome back"}</h1>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-xl border bg-white p-4 shadow-sm sm:p-6">
                <label className="block font-medium" htmlFor="login-email">Email
                <input
                    id="login-email"
                    type="email"
                    name="email"
                    placeholder="Email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="w-full rounded-lg border p-3"
                />
                </label>

                <label className="block font-medium" htmlFor="login-password">Password
                <input
                    id="login-password"
                    type="password"
                    name="password"
                    placeholder="Password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    className="w-full rounded-lg border p-3"
                />
                </label>

                <label className="flex min-h-11 items-center gap-3">
                    <input className="size-5" type="checkbox"
                        type="checkbox"
                        name="rememberMe"
                        checked={formData.rememberMe}
                        onChange={handleChange}
                    />
                    Remember me
                </label>

                <button type="submit" disabled={loading}>
                    {loading ? "Logging in..." : adminOnly ? "Sign in" : "Login"}
                </button>
            </form>

            {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
        </main>
    );
}

export default Login;
