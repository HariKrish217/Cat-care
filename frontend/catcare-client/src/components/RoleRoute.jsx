
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function RoleRoute({ allowedRoles }) {
    const { user, authLoading, authCheckedPath } = useAuth();
    const location = useLocation();

    if (authLoading || authCheckedPath !== location.pathname) {
        return <p>Checking permissions...</p>;
    }

    if (!user) {
        return <Navigate to={allowedRoles.includes("Administrator") ? "/admin/login" : "/login"} replace />;
    }

    const hasRequiredRole = user.roles?.some(role =>
        allowedRoles.includes(role)
    );

    if (!hasRequiredRole) {
        return <Navigate to="/unauthorized" replace />;
    }

    return <Outlet />;
}

export default RoleRoute;
