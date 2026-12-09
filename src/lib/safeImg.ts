// Shared by the site build (src/lib/posts.ts) and the dashboard preview (src/dashboard/miniMarkdown.ts).
// Pulls <img> tags out of Markdown, keeping only src (site path or https), alt, width, height
// and loading. Everything else in the text is left for the caller to escape.
export function extractSafeImgs(body: string): { text: string; restore: (html: string) => string } {
  const imgs: string[] = [];
  const text = body.replace(/<img\s[^>]*>/gi, (tag) => {
    const attr = (name: string) => tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, "i"))?.[1];
    const src = attr("src") ?? "";
    if (!/^(\/(?!\/)|https:\/\/)/.test(src)) return tag; // anything else gets escaped below
    const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    const num = (v?: string) => (v && /^\d{1,5}$/.test(v) ? v : undefined);
    const parts = [`src="${esc(src)}"`, `alt="${esc(attr("alt") ?? "")}"`];
    const w = num(attr("width"));
    const h = num(attr("height"));
    if (w) parts.push(`width="${w}"`);
    if (h) parts.push(`height="${h}"`);
    parts.push(`loading="${attr("loading") === "eager" ? "eager" : "lazy"}"`, `decoding="async"`);
    imgs.push(`<img ${parts.join(" ")} />`);
    return `\u0000IMG${imgs.length - 1}\u0000`;
  });
  const restore = (html: string) => html.replace(/\u0000IMG(\d+)\u0000/g, (_m, i) => imgs[Number(i)]);
  return { text, restore };
}
