
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "../context/useAuth";

function ProtectedRoute({ loginPath = "/login" }) {
    const { user, authLoading, authCheckedPath, checkAuthentication } = useAuth();
    const location = useLocation();

    useEffect(() => {
        if (authCheckedPath !== location.pathname) {
            void checkAuthentication(location.pathname);
        }
    }, [authCheckedPath, checkAuthentication, location.pathname]);

    if (authLoading || authCheckedPath !== location.pathname) {
        return <p>Checking authentication...</p>;
    }

    if (!user) {
        return <Navigate to={loginPath} replace state={{ from: location }} />;
    }

    return <Outlet />;
}

export default ProtectedRoute;
