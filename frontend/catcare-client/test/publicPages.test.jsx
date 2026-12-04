import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import App from "../src/App";
import { AuthProvider } from "../src/context/AuthContext";
import { ThemeProvider } from "../src/context/ThemeProvider";
import publishedArticles from "../public/content/articles/index.json";

const articles = [
    {
        slug: "calm-cat", title: "Helping a Cat Feel Safe", excerpt: "Practical settling-in advice.",
        category: "Behaviour & Enrichment", categorySlug: "behaviour-enrichment", publishedAt: "2026-11-20T00:00:00Z", contributorName: "Nila Raman",
        contentMarkdown: "## A gentle start\n\nGive **your cat** a quiet room.\n\n- Fresh water\n- A safe hiding place",
        contentJson: null, featuredImage: "/images/calm-cat.jpg"
    },
    {
        slug: "feeding-basics", title: "Feeding Basics", excerpt: "A feeding guide.",
        category: "Nutrition & Feeding", categorySlug: "nutrition-feeding", publishedAt: "2026-11-18T00:00:00Z",
        contentMarkdown: "Feed with care.", contentJson: null, featuredImage: null
    },
    {
        slug: "tiptap-story", title: "A Rich Text Story", excerpt: "Structured editorial content.",
        category: "Cat Health", categorySlug: "health-veterinary-care", publishedAt: "2026-11-17T00:00:00Z",
        contentMarkdown: "Fallback text.",
        contentJson: JSON.stringify({ type: "doc", content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Structured care" }] }, { type: "paragraph", content: [{ type: "text", text: "Use " }, { type: "text", marks: [{ type: "bold" }], text: "gentle handling" }] }] }),
        featuredImage: null
    }
];
const categories = [{ slug: "behaviour-enrichment", name: "Behaviour & Enrichment", description: "Training and mental stimulation.", articleCount: 0 }];

function setupFetch() {
    const fetchMock = vi.fn(async input => {
        const url = String(input);
        if (url === "/api/auth/me") throw new TypeError("Failed to fetch");
        if (url === "/content/articles/index.json") return { status: 200, ok: true, json: async () => articles };
        if (url === "/content/categories.json") return { status: 200, ok: true, json: async () => categories };
        throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

function renderPage(path) {
    function RouteProbe() {
        return <output data-testid="current-route">{useLocation().pathname}</output>;
    }
    return render(<MemoryRouter initialEntries={[path]}><ThemeProvider><AuthProvider><App /></AuthProvider><RouteProbe /></ThemeProvider></MemoryRouter>);
}

beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
    setupFetch();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("API-independent public pages", () => {
    it("renders homepage topics and recent static stories", async () => {
        renderPage("/");
        expect(await screen.findByRole("heading", { name: "A better world for every cat." })).toBeInTheDocument();
        expect(screen.getByText("Training and mental stimulation.")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Helping a Cat Feel Safe/ })).toHaveAttribute("href", "/articles/calm-cat");
        expect(screen.getByText("By Nila Raman")).toBeInTheDocument();
        expect(screen.getAllByRole("link", { name: "Write with us" })[0]).toHaveAttribute("href", "/write-with-us");
        expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Register" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
        expect(window.document.title).toContain("MewsPaper");
        expect(console.error.mock.calls.flat().join(" ")).not.toContain("unique \"key\"");
    });

    it("renders static article cards and applies a selected category", async () => {
        renderPage("/articles?category=behaviour-enrichment");
        expect(await screen.findByRole("heading", { name: "Behaviour & Enrichment" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Helping a Cat Feel Safe" })).toBeInTheDocument();
        expect(screen.getByText("By Nila Raman")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Feeding Basics" })).not.toBeInTheDocument();
        expect(window.document.querySelector('link[rel="canonical"]')?.href).toContain("/articles?category=behaviour-enrichment");
    });

    it("uses the MewsPaper byline fallback when an article has no contributor metadata", async () => {
        renderPage("/articles");
        expect(await screen.findByRole("heading", { name: "MewsPaper Articles" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Feeding Basics" })).toBeInTheDocument();
        expect(screen.getAllByText("By MewsPaper").length).toBeGreaterThan(0);
    });

    it("renders article Markdown and article metadata", async () => {
        renderPage("/articles/calm-cat");
        expect(await screen.findByRole("heading", { name: "Helping a Cat Feel Safe" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "A gentle start" })).toBeInTheDocument();
        expect(screen.getByText("your cat").tagName).toBe("STRONG");
        expect(screen.getByText("Fresh water").closest("li")).toBeInTheDocument();
        expect(screen.getByText(/Nila Raman/)).toBeInTheDocument();
        await waitFor(() => expect(window.document.title).toBe("Helping a Cat Feel Safe | MewsPaper"));
        expect(window.document.querySelector('meta[property="og:type"]')?.content).toBe("article");
    });

    it("renders TipTap JSON article content", async () => {
        renderPage("/articles/tiptap-story");
        expect(await screen.findByRole("heading", { name: "A Rich Text Story" })).toBeInTheDocument();
        expect(await screen.findByText("Structured care")).toBeInTheDocument();
        expect(screen.getByText("gentle handling").tagName).toBe("STRONG");
    });

    it("keeps the current long-form published TipTap article visible after the editor mounts", async () => {
        const article = publishedArticles.find(item => item.contentJson);
        expect(article).toBeDefined();
        vi.stubGlobal("fetch", vi.fn(async input => {
            if (String(input) === "/api/auth/me") throw new TypeError("Failed to fetch");
            if (String(input) === "/content/articles/index.json") return { status: 200, ok: true, json: async () => publishedArticles };
            throw new Error(`Unexpected request: ${String(input)}`);
        }));

        renderPage(`/articles/${article.slug}`);

        expect(await screen.findAllByRole("heading", { name: article.title })).toHaveLength(1);
        await waitFor(() => expect([...window.document.querySelectorAll(".markdown-content p")].some(paragraph => paragraph.textContent.includes("Cats are often described as independent animals."))).toBe(true));
        expect(screen.getByRole("heading", { name: "Not every cat expresses affection in the same way" })).toBeInTheDocument();
    });

    it("shows a not-found state for an unknown article slug", async () => {
        renderPage("/articles/not-published");
        expect(await screen.findByRole("heading", { name: "Article not found" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Back to articles" })).toHaveAttribute("href", "/articles");
    });

    it.each([["/about", "A better world for every cat."], ["/contact", "Get in touch"], ["/write-with-us", "Good ideas and valuable experiences can come from anywhere."]])("renders the public page at %s", async (path, heading) => {
        renderPage(path);
        expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
        const title = path === "/about" ? "About" : path === "/contact" ? "Contact" : "Write with us";
        await waitFor(() => expect(window.document.title).toContain(title));
    });

    it("shows the official contact email as a mailto link", async () => {
        renderPage("/contact");
        const email = await screen.findByRole("link", { name: "hello.mewspaper@gmail.com" });
        expect(email).toHaveAttribute("href", "mailto:hello.mewspaper@gmail.com");
        expect(screen.queryByText(/configure the publication contact/i)).not.toBeInTheDocument();
    });

    it("provides the official contribution email and action", async () => {
        renderPage("/write-with-us");
        expect(await screen.findByRole("link", { name: "Send us your contribution idea" })).toHaveAttribute("href", "mailto:hello.mewspaper@gmail.com?subject=Contribution%20idea");
        expect(screen.getByText("hello.mewspaper@gmail.com")).toBeInTheDocument();
        expect(screen.getByText(/does not guarantee publication/i)).toBeInTheDocument();
    });

    it("shows category labels from the static article category field", async () => {
        renderPage("/");
        await screen.findByRole("heading", { name: "A better world for every cat." });
        expect(screen.getAllByText("Behaviour & Enrichment").length).toBeGreaterThan(1);
    });

    it.each([
        ["/", "A better world for every cat.", ["/content/categories.json", "/content/articles/index.json"]],
        ["/articles", "MewsPaper Articles", ["/content/articles/index.json"]],
        ["/articles/calm-cat", "Helping a Cat Feel Safe", ["/content/articles/index.json"]],
        ["/about", "A better world for every cat.", []],
        ["/contact", "Get in touch", []],
        ["/write-with-us", "Good ideas and valuable experiences can come from anywhere.", []]
    ])("keeps article data API-independent on %s", async (path, heading, expectedStaticRequests) => {
        const fetchMock = setupFetch();
        renderPage(path);
        expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
        await waitFor(() => {
            const requests = fetchMock.mock.calls.map(([url]) => String(url));
            for (const expected of expectedStaticRequests) expect(requests).toContain(expected);
        });
        const requests = fetchMock.mock.calls.map(([url]) => String(url));
        expect(requests.filter(url => url.startsWith("/api/"))).toEqual([]);
        expect(requests.some(url => url.startsWith("/api/articles") || url.startsWith("/api/categories"))).toBe(false);
    });

    it("renders an empty article index without breaking the listing", async () => {
        vi.stubGlobal("fetch", vi.fn(async url => {
            if (String(url) === "/api/auth/me") throw new TypeError("Failed to fetch");
            return { status: 200, ok: true, json: async () => [] };
        }));
        renderPage("/articles");
        expect(await screen.findByText("No published articles yet. Please check back soon.")).toBeInTheDocument();
    });

    it("does not expose reader registration", async () => {
        renderPage("/register");
        expect(await screen.findByText("404 - Page not found")).toBeInTheDocument();
    });

    it("redirects unauthenticated administrators to the dedicated login route", async () => {
        renderPage("/admin");
        expect(await screen.findByRole("heading", { name: "Administrator sign in" })).toBeInTheDocument();
        await waitFor(() => expect(screen.getByTestId("current-route").textContent).toBe("/admin/login"));
        expect(screen.queryByRole("heading", { name: "Administrator review queue" })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Register" })).not.toBeInTheDocument();
    });

    it("denies an authenticated author access to the admin dashboard", async () => {
        vi.stubGlobal("fetch", vi.fn(async url => {
            if (String(url) === "/api/auth/me") return { status: 200, ok: true, json: async () => ({ displayName: "Author", roles: ["Author"] }) };
            if (String(url) === "/content/categories.json") return { status: 200, ok: true, json: async () => categories };
            if (String(url) === "/content/articles/index.json") return { status: 200, ok: true, json: async () => articles };
            throw new Error(`Unexpected request: ${String(url)}`);
        }));
        renderPage("/admin");
        expect(await screen.findByRole("heading", { name: "Access denied" })).toBeInTheDocument();
        expect(screen.getByText("You don't have permission to access this page.")).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Administrator review queue" })).not.toBeInTheDocument();
    });

    it("redirects an already authenticated administrator from admin login", async () => {
        vi.stubGlobal("fetch", vi.fn(async url => {
            if (String(url) === "/api/auth/me") return { status: 200, ok: true, json: async () => ({ displayName: "Editor", roles: ["Administrator"] }) };
            if (String(url) === "/api/admin/reviews/pending") return { status: 200, ok: true, json: async () => ({ reviews: [] }) };
            if (String(url) === "/content/categories.json") return { status: 200, ok: true, json: async () => categories };
            if (String(url) === "/content/articles/index.json") return { status: 200, ok: true, json: async () => articles };
            throw new Error(`Unexpected request: ${String(url)}`);
        }));
        renderPage("/admin/login");
        expect(await screen.findByRole("heading", { name: "Administrator review queue" })).toBeInTheDocument();
        await waitFor(() => expect(screen.getByTestId("current-route").textContent).toBe("/admin"));
    });

    it("preserves administrator sign-in and the private logout control", async () => {
        let authenticated = false;
        const fetchMock = vi.fn(async (input, options = {}) => {
            const url = String(input);
            if (url === "/api/auth/login") {
                authenticated = true;
                return { status: 200, ok: true, json: async () => ({}) };
            }
            if (url === "/api/auth/me") {
                return authenticated
                    ? { status: 200, ok: true, json: async () => ({ displayName: "Editor", roles: ["Administrator"] }) }
                    : { status: 401, ok: false, json: async () => ({ title: "Unauthorized" }) };
            }
            if (url === "/api/admin/reviews/pending") return { status: 200, ok: true, json: async () => ({ reviews: [] }) };
            if (url === "/api/auth/logout") {
                authenticated = false;
                return { status: 204, ok: true, json: async () => null };
            }
            if (url === "/content/categories.json") return { status: 200, ok: true, json: async () => categories };
            if (url === "/content/articles/index.json") return { status: 200, ok: true, json: async () => articles };
            throw new Error(`Unexpected request: ${url} ${options.method || "GET"}`);
        });
        vi.stubGlobal("fetch", fetchMock);

        renderPage("/admin/login");
        await screen.findByRole("button", { name: "Sign in" });
        fireEvent.change(screen.getByLabelText("Email"), { target: { value: "editor@example.test" } });
        fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password" } });
        fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

        expect(await screen.findByRole("heading", { name: "Administrator review queue" })).toBeInTheDocument();
        await waitFor(() => expect(screen.getByTestId("current-route").textContent).toBe("/admin"));
        expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
        expect(screen.getByRole("navigation", { name: "Administrator navigation" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/admin");
        expect(screen.getByRole("link", { name: "Reviews" })).toHaveAttribute("href", "/admin#reviews");
        expect(screen.getByRole("link", { name: "Articles" })).toHaveAttribute("href", "/articles");
        expect(screen.queryByRole("navigation", { name: "Primary navigation" })).not.toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledWith("/api/auth/login", expect.objectContaining({ method: "POST" }));

        fireEvent.click(screen.getByRole("button", { name: "Logout" }));
        await waitFor(() => expect(screen.getByTestId("current-route").textContent).toBe("/admin/login"));
        expect(await screen.findByRole("heading", { name: "Administrator sign in" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
    });

    it("shows a login error when administrator credentials are rejected", async () => {
        vi.stubGlobal("fetch", vi.fn(async input => {
            const url = String(input);
            if (url === "/api/auth/me") return { status: 401, ok: false, json: async () => ({ message: "Unauthorized" }) };
            if (url === "/api/auth/login") return { status: 401, ok: false, json: async () => ({ message: "Invalid email or password." }) };
            if (url === "/content/categories.json") return { status: 200, ok: true, json: async () => categories };
            if (url === "/content/articles/index.json") return { status: 200, ok: true, json: async () => articles };
            throw new Error(`Unexpected request: ${url}`);
        }));
        renderPage("/admin/login");
        await screen.findByRole("button", { name: "Sign in" });
        fireEvent.change(screen.getByLabelText("Email"), { target: { value: "admin@example.test" } });
        fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong-password" } });
        fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
        expect(screen.getByTestId("current-route").textContent).toBe("/admin/login");
    });
});
