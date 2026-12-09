import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

export const prerender = true;

// The articles kept as files in src/content/blog, so the dashboard can list them and
// open them for editing. These articles are already public on /blog; this only
// repackages their text. A dashboard edit of one is stored in Firestore (id "file-<slug>")
// and replaces the file version on the site until that edit is deleted.
export const GET: APIRoute = async () => {
  const posts = (await getCollection("blog")).map((e) => ({
    slug: e.slug,
    title: e.data.title,
    description: e.data.description,
    metaTitle: e.data.metaTitle ?? "",
    icon: e.data.icon,
    coverBase: e.data.cover ?? "",
    coverAlt: e.data.coverAlt ?? "",
    pubDate: e.data.pubDate ? e.data.pubDate.toISOString().slice(0, 10) : "",
    body: e.body.trim(),
  }));
  return new Response(JSON.stringify(posts), { headers: { "content-type": "application/json; charset=utf-8" } });
};
