// Shared by the site build (src/pages/posts-version.txt.ts) and the hourly GitHub check
// (scripts/posts-changed.mjs): a short fingerprint of the dashboard blog posts that should be
// live right now. When the fingerprint in Firestore differs from the one on the live site,
// the workflow rebuilds and deploys; otherwise it stops after a few seconds.

/** Today's date as YYYY-MM-DD in the dealership's time zone. */
export function todayInKnoxville(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
}

/** A post is live when it is published and its publish date (YYYY-MM-DD) has arrived. */
export function isLive(post, today = todayInKnoxville()) {
  return post.status === "published" && !!post.slug && String(post.pubDate || "") <= today;
}

/** djb2 fingerprint over slug, last update and date of every live post. */
export function postsHash(posts, today = todayInKnoxville()) {
  const key = posts
    .filter((p) => isLive(p, today))
    .map((p) => `${p.slug}|${p.updatedAt || ""}|${p.pubDate || ""}`)
    .sort()
    .join("\n");
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h) ^ key.charCodeAt(i);
  return `v1-${(h >>> 0).toString(36)}-${key ? key.split("\n").length : 0}`;
}
