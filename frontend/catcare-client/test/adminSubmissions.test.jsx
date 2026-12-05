import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import App from "../src/App";
import { AuthProvider } from "../src/context/AuthContext";
import { ThemeProvider } from "../src/context/ThemeProvider";

vi.mock("../src/components/LazyRichTextEditor", () => ({
    default: ({ onChange }) => <textarea aria-label="Article body" onChange={event => onChange(event.target.value)} />
}));

const categories = [{ categoryId: 1, name: "Health & Veterinary Care", slug: "health-veterinary-care" }];

function renderRoute(path) {
    function RouteProbe() {
        return <output data-testid="current-route">{useLocation().pathname}</output>;
    }
    return render(<MemoryRouter initialEntries={[path]}><ThemeProvider><AuthProvider><App /></AuthProvider><RouteProbe /></ThemeProvider></MemoryRouter>);
}

function adminFetch({ role = "Administrator", createResponse = { articleId: 5, revisionId: 9 }, pending = [] } = {}) {
    return vi.fn(async (input, options = {}) => {
        const url = String(input);
        if (url === "/api/auth/me") {
            if (!role) return { status: 401, ok: false, json: async () => ({ message: "Unauthorized" }) };
            return { status: 200, ok: true, json: async () => ({ displayName: "Editor", roles: [role] }) };
        }
        if (url === "/api/articles/categories") return { status: 200, ok: true, json: async () => categories };
        if (url === "/api/articles/mine?page=1&pageSize=50") return { status: 200, ok: true, json: async () => ({ articles: pending, totalCount: pending.length }) };
        if (url === "/api/articles" && options.method === "POST") return { status: 201, ok: true, json: async () => createResponse };
        if (url === "/api/auth/logout") return { status: 200, ok: true, json: async () => ({}) };
        if (url === "/content/categories.json") return { status: 200, ok: true, json: async () => [] };
        if (url === "/content/articles/index.json") return { status: 200, ok: true, json: async () => [] };
        throw new Error(`Unexpected request: ${url}`);
    });
}

beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("administrator article submissions", () => {
    it("keeps administrator navigation links and logout available in the mobile menu", async () => {
        vi.stubGlobal("fetch", adminFetch());
        renderRoute("/admin");
        const menuButton = await screen.findByRole("button", { name: "Open administrator menu" });
        fireEvent.click(menuButton);
        expect(screen.getByRole("button", { name: "Close administrator menu" })).toHaveAttribute("aria-expanded", "true");
        const mobileMenu = document.getElementById("admin-mobile-navigation");
        expect(mobileMenu).toHaveTextContent("Dashboard");
        expect(mobileMenu).toHaveTextContent("Publishing");
        expect(mobileMenu).toHaveTextContent("Submissions");
        expect(mobileMenu).toHaveTextContent("New submission");
        expect(mobileMenu).toHaveTextContent("Reviews");
        expect(mobileMenu).toHaveTextContent("Articles");
        expect(within(mobileMenu).getByRole("button", { name: "Logout" })).toBeInTheDocument();
        fireEvent.keyDown(window, { key: "Escape" });
        expect(document.getElementById("admin-mobile-navigation")).not.toBeInTheDocument();
        expect(menuButton).toHaveFocus();
    });

    it("redirects anonymous users away from submissions to administrator login", async () => {
        vi.stubGlobal("fetch", adminFetch({ role: null }));
        renderRoute("/admin/articles");
        expect(await screen.findByRole("heading", { name: "Administrator sign in" })).toBeInTheDocument();
        await waitFor(() => expect(screen.getByTestId("current-route").textContent).toBe("/admin/login"));
    });

    it("rejects an authenticated Author from the submissions routes", async () => {
        vi.stubGlobal("fetch", adminFetch({ role: "Author" }));
        renderRoute("/admin/articles");
        expect(await screen.findByRole("heading", { name: "Access denied" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Article submissions" })).not.toBeInTheDocument();
    });

    it("lets the Administrator create a draft with private contributor details and references", async () => {
        const fetchMock = adminFetch();
        vi.stubGlobal("fetch", fetchMock);
        renderRoute("/admin/articles/create");

        expect(await screen.findByRole("heading", { name: "Create article submission" })).toBeInTheDocument();
        expect(screen.getByLabelText("Contributor name")).toBeRequired();
        fireEvent.change(screen.getByLabelText("Contributor name"), { target: { value: "Leela Sen" } });
        fireEvent.change(screen.getByLabelText("Professional background or credentials (optional)"), { target: { value: "Community cat rescuer" } });
        fireEvent.change(screen.getByLabelText("Contributor email (private; never published)"), { target: { value: "leela.private@example.test" } });
        fireEvent.change(screen.getByLabelText("Short author biography (optional)"), { target: { value: "Leela cares for rescued cats." } });
        fireEvent.change(screen.getByLabelText("Article Title"), { target: { value: "Keeping rescued cats hydrated" } });
        fireEvent.change(screen.getByLabelText("Summary"), { target: { value: "Practical ways to encourage safe water intake." } });
        fireEvent.change(screen.getByLabelText("Category"), { target: { value: "1" } });
        fireEvent.change(screen.getByLabelText("Article body"), { target: { value: JSON.stringify({ type: "doc", content: [] }) } });
        fireEvent.click(screen.getByRole("button", { name: "Add reference" }));
        fireEvent.change(screen.getByLabelText("Reference title"), { target: { value: "Feline care guide" } });
        fireEvent.change(screen.getByLabelText("Source or publisher (optional)"), { target: { value: "MewsPaper reference library" } });
        fireEvent.change(screen.getByLabelText("Source URL"), { target: { value: "https://example.test/feline-care" } });
        fireEvent.click(screen.getByRole("button", { name: "Save Draft" }));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/articles", expect.objectContaining({ method: "POST" })));
        const [, options] = fetchMock.mock.calls.find(([url, opts]) => String(url) === "/api/articles" && opts?.method === "POST");
        const payload = JSON.parse(options.body);
        expect(payload).toMatchObject({ contributorName: "Leela Sen", contributorBackground: "Community cat rescuer", contributorEmail: "leela.private@example.test", contributorBio: "Leela cares for rescued cats.", categoryId: 1 });
        expect(payload.references).toEqual([{ title: "Feline care guide", sourceName: "MewsPaper reference library", sourceUrl: "https://example.test/feline-care" }]);
        await waitFor(() => expect(screen.getByTestId("current-route").textContent).toBe("/admin/articles"));
    });
});
