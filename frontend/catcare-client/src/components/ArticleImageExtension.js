import { Node } from "@tiptap/core";

const ArticleImage = Node.create({
    name: "image",
    group: "block",
    atom: true,
    draggable: true,
    addAttributes() {
        return {
            src: { default: null, parseHTML: element => element.querySelector("img")?.getAttribute("src") || element.getAttribute("src"), renderHTML: () => ({}) },
            alt: { default: "", parseHTML: element => element.querySelector("img")?.getAttribute("alt") || "", renderHTML: () => ({}) },
            caption: { default: "", parseHTML: element => element.querySelector("figcaption")?.getAttribute("data-caption") || "", renderHTML: () => ({}) },
            credit: { default: "", parseHTML: element => element.querySelector("figcaption")?.getAttribute("data-credit") || "", renderHTML: () => ({}) }
        };
    },
    parseHTML() { return [{ tag: "figure[data-type='article-image']" }, { tag: "img[src]" }]; },
    renderHTML({ node, HTMLAttributes }) {
        const imageAttributes = { src: node.attrs.src, alt: node.attrs.alt || "" };
        const caption = node.attrs.caption || node.attrs.credit
            ? ["figcaption", { class: "article-image-caption", "data-caption": node.attrs.caption || "", "data-credit": node.attrs.credit || "" },
                ...(node.attrs.caption ? [node.attrs.caption] : []),
                ...(node.attrs.credit ? [node.attrs.caption ? " · " : "", node.attrs.credit] : [])]
            : null;
        return ["figure", { ...HTMLAttributes, "data-type": "article-image", class: "article-inline-image" }, ["img", imageAttributes], ...(caption ? [caption] : [])];
    }
});

export default ArticleImage;
