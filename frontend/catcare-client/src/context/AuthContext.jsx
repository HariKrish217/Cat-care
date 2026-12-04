
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { apiFetch, jsonBody } from "../api";
import AuthContext from "./auth-context";

function isAuthenticationRoute(pathname) {
    return pathname === "/login" || /^\/(admin|author)(\/|$)/.test(pathname);
}

export function AuthProvider({ children }) {
    const location = useLocation();
    const [user, setUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(false);
    const [authCheckedPath, setAuthCheckedPath] = useState(null);
    const authenticationRequest = useRef(null);

    const checkAuthentication = useCallback((pathname = location.pathname) => {
        if (authenticationRequest.current?.pathname === pathname) {
            return authenticationRequest.current.promise;
        }

        const promise = (async () => {
            setAuthLoading(true);
            try {
                const userData = await apiFetch("/api/auth/me");
                setUser(userData);
            } catch (error) {
                setUser(null);
                if (error.status !== 401) console.error("Authentication check failed:", error);
            } finally {
                if (authenticationRequest.current?.promise === promise) {
                    authenticationRequest.current = null;
                    setAuthCheckedPath(pathname);
                    setAuthLoading(false);
                }
            }
        })();
        authenticationRequest.current = { pathname, promise };
        return promise;
    }, [location.pathname]);

    useEffect(() => {
        if (isAuthenticationRoute(location.pathname)) {
            void checkAuthentication(location.pathname);
        }
    }, [location.pathname, checkAuthentication]);

    // Log in using the .NET API.
    async function login(credentials) {
        setAuthLoading(true);
        try {
            await apiFetch("/api/auth/login", {
                method: "POST",
                body: jsonBody(credentials)
            });
            const userData = await apiFetch("/api/auth/me");
            setUser(userData);
            setAuthCheckedPath(location.pathname);
            return userData;
        } finally {
            setAuthLoading(false);
        }
    }

    // Log out using the .NET API.
    async function logout() {
        await apiFetch("/api/auth/logout", {
            method: "POST",
        });

        setUser(null);
        setAuthCheckedPath(null);
    }

    const value = {
        user,
        authLoading,
        authCheckedPath,
        checkAuthentication,
        login,
        logout
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}
