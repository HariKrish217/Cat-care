import ReactMarkdown from "react-markdown";

function safeHref(value) {
    if (typeof value !== "string") return null;
    try {
        const url = new URL(value);
        return ["http:", "https:", "mailto:"].includes(url.protocol) ? value : null;
    } catch {
        return null;
    }
}

function safeImageSource(value) {
    if (typeof value !== "string") return null;
    try {
        const url = new URL(value, window.location.origin);
        if (url.protocol !== "http:" && url.protocol !== "https:") return null;
        if (value.startsWith("/")) return value.startsWith("/images/articles/") && !value.includes("\\") ? value : null;
        return value;
    } catch { return null; }
}

function textWithMarks(node, key) {
    let content = node.text || "";
    for (const [index, mark] of (Array.isArray(node.marks) ? node.marks : []).entries()) {
        switch (mark.type) {
            case "bold": content = <strong key={`${key}-bold-${index}`}>{content}</strong>; break;
            case "italic": content = <em key={`${key}-italic-${index}`}>{content}</em>; break;
            case "underline": content = <u key={`${key}-underline-${index}`}>{content}</u>; break;
            case "strike": content = <s key={`${key}-strike-${index}`}>{content}</s>; break;
            case "code": content = <code key={`${key}-code-${index}`}>{content}</code>; break;
            case "link": {
                const href = safeHref(mark.attrs?.href);
                if (href) content = <a key={`${key}-link-${index}`} href={href}>{content}</a>;
                break;
            }
            default: break;
        }
    }
    return content;
}

function renderNode(node, key) {
    if (!node || typeof node !== "object") return null;
    const children = Array.isArray(node.content)
        ? node.content.map((child, index) => renderNode(child, `${key}-${index}`))
        : null;

    switch (node.type) {
        case "doc": return children;
        case "text": return textWithMarks(node, key);
        case "paragraph": return <p key={key}>{children}</p>;
        case "heading": {
            const level = Math.min(3, Math.max(1, Number(node.attrs?.level) || 1));
            const Heading = `h${level}`;
            return <Heading key={key}>{children}</Heading>;
        }
        case "bulletList": return <ul key={key}>{children}</ul>;
        case "orderedList": return <ol key={key}>{children}</ol>;
        case "listItem": return <li key={key}>{children}</li>;
        case "blockquote": return <blockquote key={key}>{children}</blockquote>;
        case "image": {
            const src = safeImageSource(node.attrs?.src);
            if (!src) return null;
            return <figure key={key} className="my-6 min-w-0">
                <img loading="lazy" decoding="async" className="mx-auto h-auto max-h-[42rem] w-auto max-w-full rounded-lg object-contain" src={src} alt={typeof node.attrs?.alt === "string" ? node.attrs.alt : ""} />
                {(node.attrs?.caption || node.attrs?.credit) && <figcaption className="mt-2 text-center text-sm text-slate-600">
                    {node.attrs.caption && <span>{node.attrs.caption}</span>}{node.attrs.caption && node.attrs.credit && <span> · </span>}{node.attrs.credit && <span>{node.attrs.credit}</span>}
                </figcaption>}
            </figure>;
        }
        case "hardBreak": return <br key={key} />;
        case "horizontalRule": return <hr key={key} />;
        case "codeBlock": return <pre key={key}><code>{Array.isArray(node.content) ? node.content.map(child => child.text || "").join("") : ""}</code></pre>;
        default: return null;
    }
}

export default function TipTapContent({ contentJson, fallbackMarkdown = "", articleTitle }) {
    let document;
    try {
        document = typeof contentJson === "string" ? JSON.parse(contentJson) : contentJson;
    } catch {
        document = null;
    }

    if (!document || document.type !== "doc" || !Array.isArray(document.content)) {
        return <div className="markdown-content"><ReactMarkdown>{fallbackMarkdown}</ReactMarkdown></div>;
    }

    const content = document.content.slice();
    const first = content[0];
    const firstText = first?.type === "heading" && Array.isArray(first.content)
        ? first.content.map(node => node?.type === "text" ? node.text || "" : "").join("").trim()
        : "";
    if (Number(first?.attrs?.level) === 1 && articleTitle?.trim() && firstText === articleTitle.trim()) {
        content.shift();
    }
    return <article className="markdown-content">{renderNode({ ...document, content }, "article")}</article>;
}
