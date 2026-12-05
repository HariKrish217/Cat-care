import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import App from "../src/App";
import { AuthProvider } from "../src/context/AuthContext";
import { ThemeProvider } from "../src/context/ThemeProvider";

function jsonResponse(data, status = 200) {
    return { ok: status >= 200 && status < 300, status, json: async () => data };
}

function publishingFetch({ role = "Administrator", exportResponse, exportError } = {}) {
    return vi.fn(async (input, options = {}) => {
        const url = String(input);
        if (url === "/api/auth/me") {
            return role
                ? jsonResponse({ displayName: "Editor", roles: [role] })
                : jsonResponse({ message: "Unauthorized" }, 401);
        }
        if (url === "/api/admin/reviews/pending") return jsonResponse({ reviews: [] });
        if (url === "/api/admin/publishing/export" && options.method === "POST") {
            if (exportError) return jsonResponse({ message: exportError }, 500);
            return jsonResponse(exportResponse ?? { exportedArticles: 2, categories: 6, outputDirectory: "content" });
        }
        if (url === "/api/auth/logout") return jsonResponse({});
        throw new Error(`Unexpected request: ${url}`);
    });
}

function renderAdmin() {
    return render(<MemoryRouter initialEntries={["/admin"]}><ThemeProvider><AuthProvider><App /></AuthProvider></ThemeProvider></MemoryRouter>);
}

beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("administrator static publishing", () => {
    it("exports published content and displays the returned article and category counts", async () => {
        const fetchMock = publishingFetch({ exportResponse: { exportedArticles: 3, categories: 6, outputDirectory: "content" } });
        vi.stubGlobal("fetch", fetchMock);
        renderAdmin();

        const button = await screen.findByRole("button", { name: "Export published content" });
        fireEvent.click(button);

        expect(await screen.findByText(/Export complete: 3 articles and 6 categories\./)).toHaveAttribute("role", "status");
        const [url, options] = fetchMock.mock.calls.find(([requestUrl]) => String(requestUrl) === "/api/admin/publishing/export");
        expect(url).toBe("/api/admin/publishing/export");
        expect(options).toMatchObject({ method: "POST", credentials: "include" });
    });

    it("shows a loading state and ignores another click until export completes", async () => {
        let resolveExport;
        const fetchMock = vi.fn(async (input, options = {}) => {
            if (input === "/api/auth/me") return jsonResponse({ displayName: "Editor", roles: ["Administrator"] });
            if (input === "/api/admin/reviews/pending") return jsonResponse({ reviews: [] });
            if (input === "/api/admin/publishing/export" && options.method === "POST") {
                return new Promise(resolve => { resolveExport = resolve; });
            }
            throw new Error(`Unexpected request: ${input}`);
        });
        vi.stubGlobal("fetch", fetchMock);
        renderAdmin();

        const button = await screen.findByRole("button", { name: "Export published content" });
        fireEvent.click(button);
        expect(await screen.findByRole("button", { name: "Exporting…" })).toBeDisabled();
        fireEvent.click(screen.getByRole("button", { name: "Exporting…" }));
        expect(fetchMock.mock.calls.filter(([url]) => url === "/api/admin/publishing/export")).toHaveLength(1);

        resolveExport(jsonResponse({ exportedArticles: 0, categories: 6, outputDirectory: "content" }));
        expect(await screen.findByRole("status")).toHaveTextContent("Export complete: 0 articles and 6 categories.");
    });

    it("displays a useful error when the export request fails", async () => {
        vi.stubGlobal("fetch", publishingFetch({ exportError: "Export service unavailable." }));
        renderAdmin();

        fireEvent.click(await screen.findByRole("button", { name: "Export published content" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Export failed: Export service unavailable.");
        expect(screen.getByRole("button", { name: "Export published content" })).toBeEnabled();
    });

    it("keeps the publishing interface administrator-only", async () => {
        vi.stubGlobal("fetch", publishingFetch({ role: "Author" }));
        renderAdmin();

        expect(await screen.findByRole("heading", { name: "Access denied" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Static publishing" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Export published content" })).not.toBeInTheDocument();
    });
});
