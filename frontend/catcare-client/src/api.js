const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export async function apiFetch(path, options = {}) {
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        credentials: "include",
        headers: {
            ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
            ...options.headers
        }
    });

    if (response.status === 204) return null;
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        const errors = data?.errors;
        const message = Array.isArray(errors)
            ? errors.join(" ")
            : errors && typeof errors === "object"
                ? Object.values(errors).flat().join(" ")
                : data?.message || data?.title || `Request failed (${response.status}).`;
        const error = new Error(message);
        error.status = response.status;
        throw error;
    }
    return data;
}

export function jsonBody(value) {
    return JSON.stringify(value);
}
