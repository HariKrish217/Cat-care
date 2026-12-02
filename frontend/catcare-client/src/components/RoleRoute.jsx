
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function RoleRoute({ allowedRoles }) {
    const { user, authLoading } = useAuth();

    if (authLoading) {
        return <p>Checking permissions...</p>;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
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
