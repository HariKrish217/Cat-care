
import { Routes, Route, useLocation, Navigate } from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";
import RoleRoute from "./components/RoleRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import AuthorDashboard from "./pages/AuthorDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import Unauthorized from "./pages/Unauthorized";
import Articles from "./pages/articles";
import Navbar from "./components/Navbar";
import CreateArticle from "./pages/CreateArticle";
import EditArticle from "./pages/EditArticle";
import ArticleDetail from "./pages/ArticleDetail";
import About from "./pages/About";
import Contact from "./pages/Contact";
import WriteWithUs from "./pages/WriteWithUs";

function NotFound() {
    return <h1>404 - Page not found</h1>;
}

function App() {
    const location = useLocation();
    const isAdminRoute = /^\/admin(\/|$)/.test(location.pathname);
    return (
        <>
         <Navbar/>
            <Routes>
                {/* Public routes */}
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Navigate to="/admin/login" replace />} />
                <Route path="/admin/login" element={<Login adminOnly />} />
                <Route path="/unauthorized" element={<Unauthorized />} />
                <Route path="/articles" element={<Articles />} />
                <Route path="/articles/:slug" element={<ArticleDetail />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/write-with-us" element={<WriteWithUs />} />

                {/* Routes requiring authentication */}
                <Route element={<ProtectedRoute loginPath="/admin/login" />}>
                    <Route element={<RoleRoute allowedRoles={["Administrator"]} />}>
                        <Route path="/admin" element={<AdminDashboard />} />
                        <Route path="/admin/articles" element={<AuthorDashboard administratorMode />} />
                        <Route path="/admin/articles/create" element={<CreateArticle administratorMode />} />
                        <Route path="/admin/articles/:articleId/edit" element={<EditArticle administratorMode />} />
                    </Route>
                </Route>

                {/* Fallback route */}
                <Route path="*" element={<NotFound />} />
            </Routes>
            {!isAdminRoute && <footer className="border-t border-slate-200 px-5 py-8 text-center text-sm text-slate-600"><p className="font-semibold text-slate-900">MewsPaper</p><p>A better world for every cat.</p><p className="mt-3"><a className="mr-4 hover:underline" href="/about">About</a><a className="mr-4 hover:underline" href="/contact">Contact</a><a className="hover:underline" href="/write-with-us">Write with us</a></p></footer>}
            <a className="site-corner-logo" href="/" aria-label="MewsPaper home">
                <img src="/mewspaper-logo-cropped.png" alt="" />
            </a>
        </>
    );
}

export default App;
