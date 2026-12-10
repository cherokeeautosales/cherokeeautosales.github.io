// All blog posts for the site: the Markdown files in src/content/blog plus the posts
// written in the staff dashboard (Firestore "posts" collection, published ones only).
// Dashboard posts are fetched once per build and become normal static pages, so search
// engines see them exactly like the file-based articles.
import { getCollection, type CollectionEntry } from "astro:content";
import type { ImageMetadata } from "astro";
import { usesSourceCover } from "./blogCover";
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore/lite";
import { firebaseConfig } from "../../key.js";
import { isLive, todayInKnoxville } from "../../scripts/posts-hash.mjs";
import { extractSafeImgs } from "./safeImg";

/** Shape of a document in the Firestore "posts" collection (written by src/dashboard/BlogManager.tsx). */
export interface DashboardPost {
  slug: string;
  title: string;
  description: string;
  metaTitle?: string;
  body: string;
  cover?: string; // full image URL (Firebase Storage)
  coverPath?: string;
  coverAlt?: string;
  pubDate?: string; // YYYY-MM-DD
  status: "draft" | "published";
  updatedAt?: string;
  /** Edited copy of a file article (same slug): when published it replaces the file version. */
  overridesFile?: boolean;
  coverFromSource?: boolean;
  /** Legacy cover selection; never used as a URL. */
  coverBase?: string;
  icon?: string;
}

export interface Post {
  slug: string;
  title: string;
  description: string;
  metaTitle?: string;
  icon: string;
  cover?: ImageMetadata;
  /** Single full image URL (dashboard posts). */
  coverUrl?: string;
  coverAlt?: string;
  pubDate?: Date;
  source: "file" | "dashboard";
  entry?: CollectionEntry<"blog">;
  body: string;
  updatedAt?: string;
}

let remote: Promise<DashboardPost[]> | undefined;

/** Published dashboard posts whose date has arrived. Cached for the whole build. */
export function fetchDashboardPosts(): Promise<DashboardPost[]> {
  remote ??= (async () => {
    try {
      const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
      const db = getFirestore(app);
      const snap = await getDocs(query(collection(db, "posts"), where("status", "==", "published")));
      const today = todayInKnoxville();
      return snap.docs.map((d) => d.data() as DashboardPost).filter((p) => isLive(p, today) && p.title);
    } catch (error) {
      // On GitHub, fail the build so the live site keeps its current posts instead of losing them.
      if (process.env.CI) throw error;
      console.warn(`[posts] Could not load dashboard posts, building without them: ${(error as Error).message}`);
      return [];
    }
  })();
  return remote;
}

const fromEntry = (e: CollectionEntry<"blog">): Post => ({
  slug: e.id,
  title: e.data.title,
  description: e.data.description,
  metaTitle: e.data.metaTitle,
  icon: e.data.icon,
  cover: e.data.cover,
  coverAlt: e.data.coverAlt,
  pubDate: e.data.pubDate,
  source: "file",
  entry: e,
  body: e.body ?? "",
});

const fromDashboard = (p: DashboardPost, original?: Post): Post => ({
  slug: p.slug,
  title: p.title,
  description: p.description,
  metaTitle: p.metaTitle || undefined,
  icon: p.icon || "FaCar",
  cover: usesSourceCover(p) ? original?.cover : undefined,
  coverUrl: p.cover || undefined,
  coverAlt: p.coverAlt || undefined,
  pubDate: p.pubDate ? new Date(`${p.pubDate}T00:00:00Z`) : undefined,
  source: "dashboard",
  body: p.body || "",
  updatedAt: p.updatedAt,
});

export async function getAllPosts(): Promise<Post[]> {
  const files = (await getCollection("blog")).map(fromEntry);
  const taken = new Set(files.map((p) => p.slug));
  const remote = await fetchDashboardPosts();
  // Published dashboard edits of file articles take the file version's place.
  const overrides = new Map(remote.filter((p) => p.overridesFile && taken.has(p.slug)).map((p) => [p.slug, p]));
  const kept = files.map((file) => {
    const override = overrides.get(file.slug);
    return override ? fromDashboard(override, file) : file;
  });
  const dashboard = remote
    .filter((p) => !overrides.has(p.slug))
    .filter((p) => {
      if (taken.has(p.slug)) {
        console.warn(`[posts] Skipped dashboard post "${p.title}": /blog/${p.slug} already exists.`);
        return false;
      }
      taken.add(p.slug);
      return true;
    })
    .map((post) => fromDashboard(post));
  return [...kept, ...dashboard].sort(
    (a, b) => (b.pubDate?.getTime() ?? 0) - (a.pubDate?.getTime() ?? 0) || a.title.localeCompare(b.title)
  );
}

/**
 * Dashboard posts are Markdown: HTML typed into them is shown as text, never run. The one
 * exception is a plain <img> tag (older articles use it to set photo sizes), rebuilt with
 * only safe attributes. Protects the site even if someone got write access to posts.
 */
export function safeMarkdown(body: string): string {
  const { text, restore } = extractSafeImgs(body);
  return restore(text.replace(/&/g, "&amp;").replace(/</g, "&lt;"));
}
