// Hourly check run by .github/workflows/astro.yml (no npm install needed).
// Reads the published dashboard posts through the Firestore REST API, compares their
// fingerprint with https://cherokeeautosalestn.com/posts-version.txt and writes
// `changed=true|false` to $GITHUB_OUTPUT. Any error answers "true" so a rebuild still happens.
import { appendFileSync } from "node:fs";
import { firebaseConfig } from "../key.js";
import { postsHash } from "./posts-hash.mjs";

const SITE = process.env.SITE_URL || "https://cherokeeautosalestn.com";

function value(v) {
  if (!v) return undefined;
  return v.stringValue ?? v.timestampValue ?? v.integerValue ?? v.booleanValue;
}

async function publishedPosts() {
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents:runQuery?key=${firebaseConfig.apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "posts" }],
        where: { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "published" } } },
      },
    }),
  });
  if (!res.ok) throw new Error(`Firestore query failed: ${res.status}`);
  const rows = await res.json();
  return rows
    .filter((r) => r.document)
    .map((r) => {
      const f = r.document.fields || {};
      return { slug: value(f.slug), status: value(f.status), pubDate: value(f.pubDate), updatedAt: value(f.updatedAt) };
    });
}

let changed = "true";
try {
  const [posts, live] = await Promise.all([
    publishedPosts(),
    fetch(`${SITE}/posts-version.txt`, { cache: "no-store" }).then((r) => (r.ok ? r.text() : "")),
  ]);
  const want = postsHash(posts);
  changed = live.trim() === want ? "false" : "true";
  console.log(`live: ${live.trim() || "(none)"}  firestore: ${want}  -> changed=${changed}`);
} catch (error) {
  console.log(`Check failed, rebuilding to be safe: ${error.message}`);
}
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
