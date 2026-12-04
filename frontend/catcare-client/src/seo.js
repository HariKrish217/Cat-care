export function setSeo({ title, description, path = "", type = "website", image = "/favicon.png", jsonLd }) {
    const siteUrl = import.meta.env.VITE_SITE_URL || window.location.origin;
    const canonical = `${siteUrl.replace(/\/$/, "")}${path}`;
    document.title = title;
    const set = (name, content, property = false) => {
        const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`;
        let node = document.head.querySelector(selector);
        if (!node) { node = document.createElement("meta"); node.setAttribute(property ? "property" : "name", name); document.head.appendChild(node); }
        node.content = content;
    };
    set("description", description);
    set("og:title", title, true); set("og:description", description, true); set("og:type", type, true); set("og:url", canonical, true); set("og:image", `${siteUrl.replace(/\/$/, "")}${image}`, true);
    set("twitter:card", "summary_large_image"); set("twitter:title", title); set("twitter:description", description);
    let link = document.head.querySelector("link[rel=canonical]");
    if (!link) { link = document.createElement("link"); link.rel = "canonical"; document.head.appendChild(link); }
    link.href = canonical;
    const old = document.head.querySelector("script[data-mewspaper-jsonld]"); old?.remove();
    if (jsonLd) { const script = document.createElement("script"); script.type = "application/ld+json"; script.dataset.mewspaperJsonld = "true"; script.textContent = JSON.stringify(jsonLd); document.head.appendChild(script); }
}
