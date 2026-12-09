import type { APIRoute } from "astro";
import { fetchDashboardPosts } from "../lib/posts";
import { postsHash } from "../../scripts/posts-hash.mjs";

export const prerender = true;

// Fingerprint of the dashboard posts in this build. The hourly GitHub check compares it with
// Firestore and only rebuilds the site when a post was published, edited or unpublished.
export const GET: APIRoute = async () =>
  new Response(postsHash(await fetchDashboardPosts()), { headers: { "content-type": "text/plain; charset=utf-8" } });
