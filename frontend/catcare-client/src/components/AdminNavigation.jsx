import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";

export default function AdminNavigation() {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const menuButton = useRef(null);

    useEffect(() => {
        if (!menuOpen) return undefined;
        function closeOnEscape(event) {
            if (event.key === "Escape") {
                setMenuOpen(false);
                menuButton.current?.focus();
            }
        }
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [menuOpen]);

    async function handleLogout() {
        try {
            await logout();
        } catch (error) {
            console.error("Logout failed:", error);
        } finally {
            navigate("/admin/login", { replace: true });
        }
    }

    function closeMenu() { setMenuOpen(false); }

    return <header className="navbar-shell relative z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <Link to="/" className="navbar-brand shrink-0" aria-label="MewsPaper home">
                <img className="navbar-logo" src="/mewspaper-logo-cropped.png" alt="MewsPaper" />
                <span className="navbar-admin-label">Admin</span>
            </Link>
            {user?.roles?.includes("Administrator") && <>
            <nav aria-label="Administrator navigation" className="hidden items-center justify-end gap-2 sm:gap-4 md:flex">
                <Link className="navbar-link min-h-11 inline-flex items-center" to="/admin">Dashboard</Link>
                <Link className="navbar-link min-h-11 inline-flex items-center" to="/admin#publishing">Publishing</Link>
                <Link className="navbar-link min-h-11 inline-flex items-center" to="/admin/articles">Submissions</Link>
                <Link className="navbar-link min-h-11 inline-flex items-center" to="/admin/articles/create">New submission</Link>
                <Link className="navbar-link min-h-11 inline-flex items-center" to="/admin#reviews">Reviews</Link>
                <Link className="navbar-link min-h-11 inline-flex items-center" to="/articles">Articles</Link>
                <button className="min-h-11" type="button" onClick={handleLogout}>Logout</button>
                <button type="button" className="theme-toggle-button" title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={theme === "dark"} onClick={toggleTheme}>
                    <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
                </button>
            </nav>
            <button ref={menuButton} type="button" className="min-h-11 min-w-11 rounded-lg border border-slate-300 bg-white text-slate-800 md:hidden" aria-label={menuOpen ? "Close administrator menu" : "Open administrator menu"} aria-expanded={menuOpen} aria-controls="admin-mobile-navigation" onClick={() => setMenuOpen(open => !open)}>
                <span aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
            </button>
            {menuOpen && <nav id="admin-mobile-navigation" aria-label="Administrator navigation" className="navbar-mobile-menu absolute inset-x-0 top-full flex flex-col gap-1 border-b border-slate-200 bg-white p-3 shadow-lg md:hidden">
                <Link className="navbar-mobile-link" to="/admin" onClick={closeMenu}>Dashboard</Link>
                <Link className="navbar-mobile-link" to="/admin#publishing" onClick={closeMenu}>Publishing</Link>
                <Link className="navbar-mobile-link" to="/admin/articles" onClick={closeMenu}>Submissions</Link>
                <Link className="navbar-mobile-link" to="/admin/articles/create" onClick={closeMenu}>New submission</Link>
                <Link className="navbar-mobile-link" to="/admin#reviews" onClick={closeMenu}>Reviews</Link>
                <Link className="navbar-mobile-link" to="/articles" onClick={closeMenu}>Articles</Link>
                <button className="min-h-11 w-full" type="button" onClick={handleLogout}>Logout</button>
                <button type="button" className="theme-toggle-button mobile-theme-toggle" title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={theme === "dark"} onClick={toggleTheme}>
                    <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
                </button>
            </nav>}
            </>}
            {!user && <Link className="navbar-link min-h-11 inline-flex items-center" to="/">Public site</Link>}
        </div>
    </header>;
}
