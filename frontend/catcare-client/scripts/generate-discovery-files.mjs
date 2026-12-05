import { isIP } from "node:net";
import { readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const siteOrigin = getProductionOrigin();
const validateOnly = process.argv.includes("--validate");
const articleIndexPath = validateOnly
    ? resolve(projectDirectory, "public/content/articles/index.json")
    : resolve(projectDirectory, "dist/content/articles/index.json");

const articles = await readArticleIndex(articleIndexPath);
const articleSlugs = articles.map((article, index) => {
    if (typeof article.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug)) {
        throw new Error(`Article index entry ${index} has an invalid slug; refusing to create a sitemap URL.`);
    }

    return article.slug;
});

if (!validateOnly) {
    const outputDirectory = resolve(projectDirectory, "dist");
    const contentDirectory = resolve(outputDirectory, "content");
    const publicPaths = ["/", "/articles", "/about", "/contact", "/write-with-us"];
    const sitemapPaths = [
        ...publicPaths,
        ...articleSlugs.map(slug => `/articles/${slug}`),
    ];
    const sitemapXml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...sitemapPaths.map(path => `  <url><loc>${escapeXml(new URL(path, `${siteOrigin}/`).href)}</loc></url>`),
        "</urlset>",
        "",
    ].join("\n");
    const robotsTxt = `User-agent: *\nAllow: /\n\nSitemap: ${siteOrigin}/sitemap.xml\n`;

    await writeFile(resolve(outputDirectory, "sitemap.xml"), sitemapXml, "utf8");
    await writeFile(resolve(outputDirectory, "robots.txt"), robotsTxt, "utf8");

    // These exporter copies are not used by the frontend. Keep one canonical,
    // root-level sitemap and robots file in the Pages artifact.
    await rm(resolve(contentDirectory, "sitemap.xml"), { force: true });
    await rm(resolve(contentDirectory, "robots.txt"), { force: true });

    console.log(`Generated sitemap.xml (${sitemapPaths.length} URLs) and robots.txt for ${siteOrigin}.`);
}

async function readArticleIndex(path) {
    let parsed;
    try {
        parsed = JSON.parse(await readFile(path, "utf8"));
    } catch (error) {
        throw new Error(`Could not read the exported article index at ${path}: ${error.message}`);
    }

    if (!Array.isArray(parsed)) {
        throw new Error(`The exported article index at ${path} must contain a JSON array.`);
    }

    return parsed;
}

function getProductionOrigin() {
    const configuredSiteUrl = process.env.VITE_SITE_URL?.trim();
    if (!configuredSiteUrl) {
        throw new Error(
            "VITE_SITE_URL is required to build production discovery files. Set it to the public HTTPS origin in Cloudflare Pages build settings (for example, https://your-project.pages.dev). Do not use localhost."
        );
    }

    let siteUrl;
    try {
        siteUrl = new URL(configuredSiteUrl);
    } catch {
        throw new Error("VITE_SITE_URL must be a valid HTTPS origin, such as https://your-project.pages.dev.");
    }

    const hostname = siteUrl.hostname.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
    if (siteUrl.protocol !== "https:" || siteUrl.username || siteUrl.password || siteUrl.pathname !== "/" || siteUrl.search || siteUrl.hash) {
        throw new Error("VITE_SITE_URL must be an HTTPS origin only, with no credentials, path, query, or fragment.");
    }

    if (isDevelopmentHost(hostname)) {
        throw new Error(`VITE_SITE_URL cannot use a localhost, private, API, or development host: ${hostname}`);
    }

    return siteUrl.origin;
}

function isDevelopmentHost(hostname) {
    const normalizedHostname = hostname.replace(/^\[|\]$/g, "");
    const ipVersion = isIP(normalizedHostname);

    if (ipVersion === 4) {
        const [first, second] = normalizedHostname.split(".").map(Number);
        if (first === 0 || first === 10 || first === 127 || (first === 169 && second === 254) ||
            (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168)) {
            return true;
        }
    }

    if (ipVersion === 6 && (normalizedHostname === "::1" || /^(fc|fd|fe80:)/i.test(normalizedHostname))) {
        return true;
    }

    if (normalizedHostname === "localhost" || /\.(localhost|local|internal|test|example|invalid)$/.test(normalizedHostname)) {
        return true;
    }

    return /^(api|backend|dev|development|staging|test)([-.]|$)/.test(normalizedHostname);
}

function escapeXml(value) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&apos;");
}
