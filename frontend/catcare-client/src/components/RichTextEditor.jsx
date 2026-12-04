import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import { Markdown } from "@tiptap/markdown";
import ArticleImage from "./ArticleImageExtension";
import InlineImageControls from "./InlineImageControls";
import TipTapContent from "./TipTapContent";

const extensions = [
    StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false, underline: false }),
    Underline,
    Link.configure({ openOnClick: false, autolink: true, defaultProtocol: "https" }),
    ArticleImage,
    Markdown
];

function parseJson(value) {
    if (!value) return null;
    try { return JSON.parse(value); } catch { return null; }
}

function ToolButton({ label, active, disabled, onClick, children }) {
    return <button type="button" title={label} aria-label={label} aria-pressed={active || false}
        disabled={disabled} onMouseDown={event => event.preventDefault()} onClick={onClick}
        className={`!rounded-md !px-2.5 !py-1.5 text-sm ${active ? "!bg-emerald-800" : "!bg-slate-100 !text-slate-800 hover:!bg-emerald-100"}`}>
        {children}
    </button>;
}

export default function RichTextEditor({ contentJson, contentMarkdown, onChange, readOnly = false, ariaLabel }) {
    const emittedContent = useRef(null);
    const [activeTab, setActiveTab] = useState("editor");
    const editor = useEditor({
        extensions,
        editorProps: { attributes: { "aria-label": ariaLabel || (readOnly ? "Article content" : "Article editor") } },
        content: { type: "doc", content: [{ type: "paragraph" }] },
        editable: !readOnly,
        onUpdate: ({ editor: current }) => {
            const value = JSON.stringify(current.getJSON());
            emittedContent.current = value;
            onChange?.(value);
        }
    });

    useEffect(() => {
        if (!editor) return;
        editor.setEditable(!readOnly);
        if (contentJson && contentJson === emittedContent.current) return;
        const parsed = parseJson(contentJson);
        if (parsed) editor.commands.setContent(parsed, { emitUpdate: false });
        else editor.commands.setContent(contentMarkdown || "", { emitUpdate: false, contentType: "markdown" });
    }, [editor, contentJson, contentMarkdown, readOnly]);

    if (!editor) return <div className="min-h-48 rounded-lg border p-4">Loading editor…</div>;

    function setLink() {
        const current = editor.getAttributes("link").href || "";
        const href = window.prompt("Enter a link (https:// or mailto:)", current);
        if (href === null) return;
        const value = href.trim();
        if (!value) editor.chain().focus().unsetLink().run();
        else if (/^(https?:\/\/|mailto:)/i.test(value)) editor.chain().focus().extendMarkRange("link").setLink({ href: value }).run();
        else window.alert("Use an http, https, or mailto link.");
    }

    const tool = (label, action, active = false, disabled = false, icon = label) =>
        <ToolButton key={label} label={label} active={active} disabled={disabled} onClick={action}>{icon}</ToolButton>;

    const markdown = editor.getMarkdown();

    return <div className="rich-text-editor min-w-0 text-slate-900">
        {!readOnly && <div className="mb-3 flex rounded-lg border border-slate-300 bg-slate-100 p-1 lg:hidden" role="tablist" aria-label="Article editing view">
            <button type="button" role="tab" aria-selected={activeTab === "editor"} className={`rich-text-tab min-h-11 flex-1 rounded-md ${activeTab === "editor" ? "rich-text-tab-active" : ""}`} onClick={() => setActiveTab("editor")}>Editor</button>
            <button type="button" role="tab" aria-selected={activeTab === "preview"} className={`rich-text-tab min-h-11 flex-1 rounded-md ${activeTab === "preview" ? "rich-text-tab-active" : ""}`} onClick={() => setActiveTab("preview")}>Preview</button>
        </div>}
        <div className={!readOnly ? "grid min-w-0 gap-4 lg:grid-cols-2" : "min-w-0"}>
        <section aria-label={readOnly ? "Article content" : "Article editor"} className={`min-w-0 ${!readOnly && activeTab !== "editor" ? "hidden lg:block" : ""}`}>
        {!readOnly && <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 p-2" aria-label="Formatting toolbar">
            <select aria-label="Text style" className="min-h-11 max-w-40 rounded border border-slate-300 bg-white px-2 text-base"
                value={editor.isActive("heading") ? String(editor.getAttributes("heading").level) : "paragraph"}
                onChange={event => event.target.value === "paragraph" ? editor.chain().focus().setParagraph().run() : editor.chain().focus().toggleHeading({ level: Number(event.target.value) }).run()}>
                <option value="paragraph">Paragraph</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option>
            </select>
            {tool("Bold", () => editor.chain().focus().toggleBold().run(), editor.isActive("bold"), !editor.can().chain().focus().toggleBold().run(), <strong>B</strong>)}
            {tool("Italic", () => editor.chain().focus().toggleItalic().run(), editor.isActive("italic"), false, <em>I</em>)}
            {tool("Underline", () => editor.chain().focus().toggleUnderline().run(), editor.isActive("underline"), false, <u>U</u>)}
            {tool("Bullet list", () => editor.chain().focus().toggleBulletList().run(), editor.isActive("bulletList"), false, "• List")}
            {tool("Numbered list", () => editor.chain().focus().toggleOrderedList().run(), editor.isActive("orderedList"), false, "1. List")}
            {tool("Block quote", () => editor.chain().focus().toggleBlockquote().run(), editor.isActive("blockquote"), false, "❝")}
            {tool("Link", setLink, editor.isActive("link"), false, "Link")}
            {tool("Undo", () => editor.chain().focus().undo().run(), false, !editor.can().undo(), "↶")}
            {tool("Redo", () => editor.chain().focus().redo().run(), false, !editor.can().redo(), "↷")}
        </div>}
        {!readOnly && <InlineImageControls editor={editor} />}
        <div className="overflow-hidden rounded-lg border border-slate-300 bg-white">
            <EditorContent editor={editor} className="rich-text-surface min-h-56 px-4 py-3" />
        </div>
        </section>
        {!readOnly && <section aria-label="Article preview" className={`min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 ${activeTab !== "preview" ? "hidden lg:block" : ""}`}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500 lg:sr-only">Preview</h2>
            <div className="markdown-content min-h-56 break-words">{markdown.trim() || editor.getJSON().content?.some(node => node.type === "image") ? <TipTapContent contentJson={editor.getJSON()} fallbackMarkdown={markdown} /> : <p className="text-slate-500 italic">Your article preview will appear here.</p>}</div>
        </section>}
        </div>
    </div>;
}
