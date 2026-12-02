
import { useEffect, useState } from "react";
import { apiFetch, jsonBody } from "../api";
import AuthContext from "./auth-context";

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);

    // Check whether an existing authentication cookie is valid.
    async function checkAuthentication() {
        try {
            const userData = await apiFetch("/api/auth/me");
            setUser(userData);
        } catch (error) {
            if (error.status === 401) {
                setUser(null);
            } else {
                console.error("Authentication check failed:", error);
                setUser(null);
            }
        } finally {
            setAuthLoading(false);
        }
    }

    // Check authentication when the application starts.
    useEffect(() => {
        Promise.resolve().then(checkAuthentication);
    }, []);

    // Log in using the .NET API.

    async function login(credentials) {
        await apiFetch("/api/auth/login", {
            method: "POST",
            body: jsonBody(credentials)
        });
        const userData = await apiFetch("/api/auth/me");

        setUser(userData);

        return userData;
    }


    // Log out using the .NET API.
    async function logout() {
        await apiFetch("/api/auth/logout", {
            method: "POST",
        });

        setUser(null);
    }

    const value = {
        user,
        authLoading,
        login,
        logout
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}
