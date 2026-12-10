import type { APIRoute } from "astro";
import { getImage } from "astro:assets";
import { getCollection } from "astro:content";

export const prerender = true;

// The articles kept as files in src/content/blog, so the dashboard can list them and
// open them for editing. These articles are already public on /blog; this only
// repackages their text. A dashboard edit of one is stored in Firestore (id "file-<slug>")
// and replaces the file version on the site until that edit is deleted.
export const GET: APIRoute = async () => {
  const posts = await Promise.all((await getCollection("blog")).map(async (e) => ({
    slug: e.id,
    title: e.data.title,
    description: e.data.description,
    metaTitle: e.data.metaTitle ?? "",
    icon: e.data.icon,
    coverPreview: e.data.cover
      ? (await getImage({ src: e.data.cover, width: 640, height: 360, fit: "cover", format: "webp" })).src
      : "",
    coverAlt: e.data.coverAlt ?? "",
    pubDate: e.data.pubDate ? e.data.pubDate.toISOString().slice(0, 10) : "",
    body: e.body?.trim() ?? "",
  })));
  return new Response(JSON.stringify(posts), { headers: { "content-type": "application/json; charset=utf-8" } });
};
