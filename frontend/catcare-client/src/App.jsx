
import { Routes, Route } from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";
import RoleRoute from "./components/RoleRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import AuthorDashboard from "./pages/AuthorDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import Unauthorized from "./pages/Unauthorized";
import Articles from "./pages/articles";
import Navbar from "./components/Navbar";
import CreateArticle from "./pages/CreateArticle";
import EditArticle from "./pages/EditArticle";
import ArticleDetail from "./pages/ArticleDetail";

function NotFound() {
    return <h1>404 - Page not found</h1>;
}

function App() {
    return (
        <>
         <Navbar/>
            <Routes>
                {/* Public routes */}
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/unauthorized" element={<Unauthorized />} />
                <Route path="/articles" element={<Articles />} />
                <Route path="/articles/:slug" element={<ArticleDetail />} />

                {/* Routes requiring authentication */}
                <Route element={<ProtectedRoute />}>
                    {/* Author-only routes */}
                    <Route element={
                        <RoleRoute allowedRoles={["Author"]} />
                    }>
                        <Route
                            path="/author"
                            element={<AuthorDashboard />}
                        />

                        <Route
                            path="/author/create"
                            element={<CreateArticle />}
                        />
                        <Route path="/author/articles/:articleId/edit" element={<EditArticle />} />
                    </Route>

                    {/* Administrator-only routes */}
                    <Route element={
                        <RoleRoute allowedRoles={["Administrator"]} />
                    }>
                        <Route
                            path="/admin"
                            element={<AdminDashboard />}
                        />
                    </Route>
                </Route>

                {/* Fallback route */}
                <Route path="*" element={<NotFound />} />
            </Routes>
        </>
    );
}

export default App;
