const contentRoot = "/content";

export async function loadStaticContent(path) {
    const response = await fetch(`${contentRoot}/${path}`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Published content is unavailable. Please try again later.");
    return response.json();
}
