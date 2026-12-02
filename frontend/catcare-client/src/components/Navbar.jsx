
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Navbar.css";

function Navbar() {
    const { user, logout, authLoading } = useAuth();
    const navigate = useNavigate();

    async function handleLogout() {
        try {
            await logout();
            navigate("/");
        } catch (error) {
            console.error("Logout failed:", error);
        }
    }

    return (
        <nav className="navbar">
            <Link to="/" className="navbar-brand">
                CatCare
            </Link>

            <div className="navbar-links">
                <Link to="/">Home</Link>
                <Link to="/articles">Articles</Link>

                {!authLoading && (
                    <>
                        {user ? (
                            <>
                                {user.roles?.includes("Author") && (
                                    <Link to="/author">
                                        Author Dashboard
                                    </Link>
                                )}

                                {user.roles?.includes("Administrator") && (
                                    <Link to="/admin">
                                        Admin Dashboard
                                    </Link>
                                )}

                                <span className="navbar-user">
                                    Hi, {user.displayName}
                                </span>

                                <button onClick={handleLogout}>
                                    Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/login">Login</Link>
                                <Link to="/register" className="register-link">
                                    Join CatCare
                                </Link>
                            </>
                        )}
                    </>
                )}
            </div>
        </nav>
    );
}

export default Navbar;
