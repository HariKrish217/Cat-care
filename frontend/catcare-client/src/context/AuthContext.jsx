
import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

const AuthContext = createContext(null);

const API_URL = "http://localhost:5193/api/auth";

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);

    // Check whether an existing authentication cookie is valid.
    async function checkAuthentication() {
        try {
            const response = await fetch(`${API_URL}/me`, {
                method: "GET",
                credentials: "include"
            });

            if (response.ok) {
                const userData = await response.json();
                setUser(userData);
            } else if (response.status === 401) {
                setUser(null);
            } else {
                throw new Error("Unable to verify your session.");
            }
        } catch (error) {
            console.error("Authentication check failed:", error);
            setUser(null);
        } finally {
            setAuthLoading(false);
        }
    }

    // Check authentication when the application starts.
    useEffect(() => {
        checkAuthentication();
    }, []);

    // Log in using the .NET API.

    async function login(credentials) {
        const response = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(credentials)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Login failed.");
        }

        const userResponse = await fetch(`${API_URL}/me`, {
            method: "GET",
            credentials: "include"
        });

        if (!userResponse.ok) {
            throw new Error("Unable to retrieve your user session.");
        }

        const userData = await userResponse.json();

        setUser(userData);

        return userData;
    }


    // Log out using the .NET API.
    async function logout() {
        const response = await fetch(`${API_URL}/logout`, {
            method: "POST",
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Logout failed. Please try again.");
        }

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

// Custom hook for accessing authentication.
export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside an AuthProvider.");
    }

    return context;
}
