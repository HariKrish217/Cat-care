import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";

export default function AdminNavigation() {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();

    async function handleLogout() {
        try {
            await logout();
        } catch (error) {
            console.error("Logout failed:", error);
        } finally {
            navigate("/admin/login", { replace: true });
        }
    }

    return <header className="navbar-shell relative z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <Link to="/" className="navbar-brand shrink-0 text-2xl font-bold text-emerald-950">MewsPaper <span className="text-sm font-medium text-slate-500">Admin</span></Link>
            {user?.roles?.includes("Administrator") && <nav aria-label="Administrator navigation" className="flex flex-wrap items-center justify-end gap-2 sm:gap-4">
                <Link className="navbar-link min-h-11 inline-flex items-center" to="/admin">Dashboard</Link>
                <Link className="navbar-link min-h-11 inline-flex items-center" to="/admin#reviews">Reviews</Link>
                <Link className="navbar-link min-h-11 inline-flex items-center" to="/articles">Articles</Link>
                {user.roles.includes("Author") && <Link className="navbar-link min-h-11 inline-flex items-center" to="/author/create">Create article</Link>}
                <button className="min-h-11" type="button" onClick={handleLogout}>Logout</button>
                <button type="button" className="theme-toggle-button" title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={theme === "dark"} onClick={toggleTheme}>
                    <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
                </button>
            </nav>}
            {!user && <Link className="navbar-link min-h-11 inline-flex items-center" to="/">Public site</Link>}
        </div>
    </header>;
}
