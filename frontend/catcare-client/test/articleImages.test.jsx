import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ArticleImageField from "../src/components/ArticleImageField";
import RichTextEditor from "../src/components/RichTextEditor";
import TipTapContent from "../src/components/TipTapContent";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("article images", () => {
    it("uploads a featured image and previews the generated public path", async () => {
        const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ imagePath: "/images/articles/generated.png" }), { status: 200 }));
        function Harness() {
            const [image, setImage] = useState({ path: "", alt: "Sunny cat", caption: "A nap", credit: "MewsPaper" });
            return <ArticleImageField image={image} onChange={setImage} />;
        }
        render(<Harness />);
        fireEvent.change(screen.getByLabelText("Upload featured image"), { target: { files: [new File(["image"], "cat.png", { type: "image/png" })] } });
        expect(await screen.findByAltText("Sunny cat")).toHaveAttribute("src", "/images/articles/generated.png");
        expect(fetchMock).toHaveBeenCalledWith("/api/admin/images/upload", expect.objectContaining({ method: "POST", body: expect.any(FormData) }));
        expect(screen.getByText("Uploaded to this site's public assets")).toBeInTheDocument();
    });

    it("previews external URLs and rejects unsafe protocols", () => {
        function Harness() {
            const [image, setImage] = useState({ path: "", alt: "Cat by a window", caption: "", credit: "" });
            return <ArticleImageField image={image} onChange={setImage} />;
        }
        render(<Harness />);
        const url = screen.getByLabelText("External image URL");
        fireEvent.change(url, { target: { value: "https://images.example/cat.jpg" } });
        expect(screen.getByAltText("Cat by a window")).toHaveAttribute("src", "https://images.example/cat.jpg");
        fireEvent.change(url, { target: { value: "javascript:alert(1)" } });
        expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid HTTP(S) URL");
        expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });

    it("inserts inline URL images with alt text, caption and credit in TipTap", async () => {
        const onChange = vi.fn();
        const { container } = render(<RichTextEditor onChange={onChange} />);
        fireEvent.click(await screen.findByRole("button", { name: "Insert image" }));
        fireEvent.change(screen.getByLabelText("Image URL"), { target: { value: "https://images.example/cat.jpg" } });
        fireEvent.change(screen.getByLabelText("Alternative text"), { target: { value: "A sleeping cat" } });
        fireEvent.change(screen.getByLabelText("Caption"), { target: { value: "Resting in the sun" } });
        fireEvent.change(screen.getByLabelText("Photographer or source credit"), { target: { value: "Photo by Asha" } });
        fireEvent.click(screen.getByRole("button", { name: "Insert URL image" }));
        await waitFor(() => expect(onChange).toHaveBeenCalled());
        const saved = JSON.parse(onChange.mock.calls.at(-1)[0]);
        const imageNode = saved.content.find(node => node.type === "image");
        expect(imageNode.attrs).toMatchObject({ src: "https://images.example/cat.jpg", alt: "A sleeping cat", caption: "Resting in the sun", credit: "Photo by Asha" });
        expect(screen.getByRole("img", { name: "A sleeping cat" })).toBeInTheDocument();

        const editorImage = container.querySelector(".rich-text-surface img");
        expect(editorImage).not.toBeNull();
        fireEvent.click(editorImage);
        fireEvent.click(await screen.findByRole("button", { name: "Edit selected image" }));
        fireEvent.change(screen.getByLabelText("Alternative text"), { target: { value: "A relaxed rescued cat" } });
        fireEvent.click(screen.getByRole("button", { name: "Save image changes" }));
        await waitFor(() => expect(JSON.parse(onChange.mock.calls.at(-1)[0]).content.find(node => node.type === "image").attrs.alt).toBe("A relaxed rescued cat"));

        fireEvent.click(container.querySelector(".rich-text-surface img"));
        fireEvent.click(await screen.findByRole("button", { name: "Edit selected image" }));
        fireEvent.click(screen.getByRole("button", { name: "Remove selected image" }));
        await waitFor(() => expect(JSON.parse(onChange.mock.calls.at(-1)[0]).content.some(node => node.type === "image")).toBe(false));
    });

    it("renders inline image credits responsively in public content", () => {
        render(<TipTapContent contentJson={{ type: "doc", content: [{ type: "image", attrs: { src: "/images/articles/cat.webp", alt: "Rescue cat", caption: "Safe at home", credit: "Photo: Leela" } }] }} />);
        const image = screen.getByRole("img", { name: "Rescue cat" });
        expect(image).toHaveAttribute("src", "/images/articles/cat.webp");
        expect(image).toHaveClass("max-w-full");
        expect(screen.getByText("Safe at home")).toBeInTheDocument();
        expect(screen.getByText("Photo: Leela")).toBeInTheDocument();
    });
});
