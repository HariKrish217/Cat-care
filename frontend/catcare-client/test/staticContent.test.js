import { afterEach, describe, expect, it, vi } from "vitest";
import { loadStaticContent } from "../src/staticContent";

afterEach(() => vi.unstubAllGlobals());

describe("loadStaticContent", () => {
    it("loads the published article index and preserves article metadata", async () => {
        const index = [{ slug: "calm-cat", title: "A Calm Cat", categorySlug: "behaviour-enrichment", publishedAt: "2026-11-20T00:00:00Z", featuredImage: "/images/cat.jpg" }];
        const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => index });
        vi.stubGlobal("fetch", fetchMock);

        await expect(loadStaticContent("articles/index.json")).resolves.toEqual(index);
        expect(fetchMock).toHaveBeenCalledWith("/content/articles/index.json", { headers: { Accept: "application/json" } });
        expect((await loadStaticContent("articles/index.json"))[0]).toMatchObject({
            slug: "calm-cat", categorySlug: "behaviour-enrichment", publishedAt: "2026-11-20T00:00:00Z", featuredImage: "/images/cat.jpg"
        });
    });

    it("rejects unavailable static content", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
        await expect(loadStaticContent("articles/index.json")).rejects.toThrow("Published content is unavailable");
    });

    it("propagates malformed JSON errors", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new SyntaxError("Invalid JSON"); } }));
        await expect(loadStaticContent("articles/index.json")).rejects.toThrow("Invalid JSON");
    });

    it("accepts empty published content", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
        await expect(loadStaticContent("articles/index.json")).resolves.toEqual([]);
    });
});
