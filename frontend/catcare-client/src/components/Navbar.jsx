
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import "./Navbar.css";

function Navbar() {
    const { user, logout, authLoading } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);

    async function handleLogout() {
        try {
            await logout();
            navigate("/");
        } catch (error) {
            console.error("Logout failed:", error);
        }
    }

    return (
        <header className="navbar-shell relative z-30 border-b border-slate-200 bg-white" onKeyDown={event => { if (event.key === "Escape") setMenuOpen(false); }}>
            <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
                <Link to="/" className="navbar-brand shrink-0 text-2xl font-bold text-emerald-950" onClick={() => setMenuOpen(false)}>CatCare</Link>
                <nav aria-label="Primary navigation" className="hidden items-center gap-5 md:flex">
                    <Link className="navbar-link" to="/">Home</Link>
                    <Link className="navbar-link" to="/articles">Articles</Link>
                    {user?.roles?.includes("Author") && <Link className="navbar-link" to="/author">Author Dashboard</Link>}
                    {user?.roles?.includes("Administrator") && <Link className="navbar-link" to="/admin">Admin Dashboard</Link>}
                </nav>
                <div className="hidden items-center gap-3 md:flex">
                    {!authLoading && (user ? <>
                        <span className="navbar-user max-w-36 truncate text-sm" title={user.displayName}>Hi, {user.displayName}</span>
                        <button className="min-h-11" onClick={handleLogout}>Logout</button>
                        <button type="button" className="theme-toggle-button" title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={theme === "dark"} onClick={toggleTheme}>
                            <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
                        </button>
                    </> : <>
                        <Link className="navbar-link" to="/login">Login</Link>
                        <Link to="/register" className="register-link inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-white">Join CatCare</Link>
                        <button type="button" className="theme-toggle-button" title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={theme === "dark"} onClick={toggleTheme}>
                            <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
                        </button>
                    </>)}
                </div>
                <button type="button" className="navbar-menu-toggle inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-xl text-slate-800 md:hidden"
                    aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen(open => !open)}>
                    <span aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
                </button>
            </div>
            {menuOpen && <nav id="mobile-navigation" aria-label="Mobile navigation" className="navbar-mobile-menu absolute inset-x-0 top-full flex flex-col gap-1 border-b border-slate-200 bg-white p-3 shadow-lg md:hidden">
                <Link className="navbar-mobile-link" to="/" onClick={() => setMenuOpen(false)}>Home</Link>
                <Link className="navbar-mobile-link" to="/articles" onClick={() => setMenuOpen(false)}>Articles</Link>
                {user?.roles?.includes("Author") && <Link className="navbar-mobile-link" to="/author" onClick={() => setMenuOpen(false)}>Author Dashboard</Link>}
                {user?.roles?.includes("Administrator") && <Link className="navbar-mobile-link" to="/admin" onClick={() => setMenuOpen(false)}>Admin Dashboard</Link>}
                {!authLoading && (user ? <>
                    <span className="px-3 py-2 text-sm text-slate-600">Signed in as {user.displayName}</span>
                    <button className="min-h-11 w-full" onClick={handleLogout}>Logout</button>
                </> : <>
                    <Link className="navbar-mobile-link" to="/login" onClick={() => setMenuOpen(false)}>Login</Link>
                    <Link className="navbar-mobile-link register-link rounded-lg font-semibold" to="/register" onClick={() => setMenuOpen(false)}>Join CatCare</Link>
                </>)}
                <button type="button" className="theme-toggle-button mobile-theme-toggle" title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={theme === "dark"} onClick={toggleTheme}>
                    <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
                </button>
            </nav>}
        </header>
    );
}

export default Navbar;
