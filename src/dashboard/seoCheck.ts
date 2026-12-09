// Live SEO checklist for the blog editor. Pure function: looks only at what is typed in the editor.
// The checks mirror what the website actually outputs for a post: the SEO title (or "<title> | Cherokee
// Auto Sales TN"), the description, the /blog/<address> URL, the Markdown body and the cover photo.

export type SeoStatus = "good" | "warn" | "bad";
export interface SeoItem {
  id: string;
  label: string;
  status: SeoStatus;
  detail: string;
}
export interface SeoReport {
  score: number; // 0-100
  items: SeoItem[];
  words: number;
  readMinutes: number;
  keywordCount: number;
  density: number; // percent
}

interface Input {
  title: string;
  metaTitle: string;
  description: string;
  slug: string;
  body: string;
  focusKeyword?: string;
  hasCover: boolean;
  coverAlt: string;
}

const SITE_HOST = "cherokeeautosalestn.com";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Markdown → plain words (drops images, link targets, code, HTML tags and formatting marks). */
function plainText(md: string) {
  return md
    .replace(/<img\b[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`{1,3}[^`]*`{1,3}/g, " ")
    .replace(/^\s*\|?\s*:?-{3,}.*$/gm, " ")
    .replace(/[#>*_|~-]+/g, " ");
}

const countPhrase = (hay: string, phrase: string) => {
  if (!phrase) return 0;
  const h = ` ${hay} `;
  let n = 0;
  let i = h.indexOf(` ${phrase} `);
  while (i !== -1) {
    n++;
    i = h.indexOf(` ${phrase} `, i + phrase.length + 1);
  }
  return n;
};

export function seoTitleOf(title: string, metaTitle: string) {
  return metaTitle.trim() || (title.trim() ? `${title.trim()} | Cherokee Auto Sales TN` : "");
}

export function analyzeSeo(p: Input): SeoReport {
  const items: SeoItem[] = [];
  const add = (id: string, label: string, status: SeoStatus, detail: string) => items.push({ id, label, status, detail });

  const seoTitle = seoTitleOf(p.title, p.metaTitle);
  const kw = norm(p.focusKeyword ?? "");
  const text = plainText(p.body);
  const words = norm(text).split(" ").filter(Boolean).length;
  const bodyNorm = norm(text);
  const keywordCount = kw ? countPhrase(bodyNorm, kw) : 0;
  const kwWords = kw ? kw.split(" ").length : 1;
  const density = words ? (keywordCount * kwWords * 100) / words : 0;

  const headings = [...p.body.matchAll(/^#{2,6}\s+(.+)$/gm)].map((m) => m[1]);
  const firstPara =
    p.body
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .find((b) => b && !/^(#|!\[|<img|\||-{3,}|>)/i.test(b)) ?? "";

  // ---- Focus keyword
  if (!kw) {
    add("kw", "Focus keyword", "warn", "Add the main phrase people would search for, e.g. “bad credit car loans Knoxville”.");
  } else {
    const inTitle = norm(seoTitle).includes(kw);
    add("kw-title", "Keyword in SEO title", inTitle ? "good" : "bad", inTitle ? "The search result title contains it." : "Put the keyword in the title or the SEO title, ideally near the start.");
    const inDesc = norm(p.description).includes(kw);
    add("kw-desc", "Keyword in description", inDesc ? "good" : "warn", inDesc ? "Google bolds it in the result." : "Use the keyword once in the description.");
    const slugWords = norm(p.slug.replace(/[-_]/g, " "));
    const kwCore = kw.split(" ").filter((w) => w.length > 2);
    const slugHits = kwCore.filter((w) => slugWords.split(" ").includes(w)).length;
    add(
      "kw-slug",
      "Keyword in web address",
      kwCore.length && slugHits === kwCore.length ? "good" : slugHits > 0 ? "warn" : "bad",
      slugHits === kwCore.length ? "The address contains it." : "Use the keyword’s main words in the web address (only possible before publishing)."
    );
    const inFirst = norm(plainText(firstPara)).includes(kw);
    add("kw-first", "Keyword in first paragraph", inFirst ? "good" : "warn", inFirst ? "Readers and Google see it right away." : "Mention the keyword in the opening paragraph.");
    const inHeading = headings.some((h) => norm(h).includes(kw));
    add("kw-head", "Keyword in a heading", inHeading ? "good" : "warn", inHeading ? "At least one heading uses it." : "Use the keyword in one ## heading.");
    if (words >= 100) {
      const st: SeoStatus = keywordCount === 0 ? "bad" : density > 3 ? "warn" : "good";
      add(
        "kw-density",
        "Keyword use in the text",
        st,
        keywordCount === 0
          ? "The keyword does not appear in the article text."
          : density > 3
          ? `Used ${keywordCount} times (${density.toFixed(1)}%). That reads as stuffing; use it more naturally.`
          : `Used ${keywordCount} time${keywordCount === 1 ? "" : "s"} (${density.toFixed(1)}%).`
      );
    }
  }

  // ---- Title & description
  const tl = seoTitle.length;
  add(
    "title-len",
    "SEO title length",
    tl === 0 ? "bad" : tl > 60 ? "warn" : tl < 30 ? "warn" : "good",
    tl === 0 ? "Add a title." : tl > 60 ? `${tl} characters. Google cuts titles at about 60.` : tl < 30 ? `${tl} characters. A little short; add detail.` : `${tl} characters.`
  );
  const dl = p.description.trim().length;
  add(
    "desc-len",
    "Description length",
    dl === 0 ? "bad" : dl > 160 ? "warn" : dl < 70 ? "warn" : "good",
    dl === 0 ? "Add a description. Without one Google picks text itself." : dl > 160 ? `${dl} characters. Google cuts it at about 160.` : dl < 70 ? `${dl} characters. Aim for 120–160.` : `${dl} characters.`
  );

  // ---- Content
  add(
    "words",
    "Article length",
    words >= 600 ? "good" : words >= 300 ? "warn" : "bad",
    words >= 600 ? `${words.toLocaleString()} words.` : `${words.toLocaleString()} words. Helpful guides that rank are usually 600+ words.`
  );
  add("headings", "Headings", headings.length >= 2 ? "good" : headings.length === 1 ? "warn" : "bad", headings.length ? `${headings.length} heading${headings.length === 1 ? "" : "s"}.` : "Split the article with ## headings.");

  const links = [...p.body.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  const internal = links.filter((u) => u.startsWith("/") || u.includes(SITE_HOST)).length;
  const external = links.length - internal;
  add(
    "links",
    "Links to your own pages",
    internal >= 2 ? "good" : internal === 1 ? "warn" : "bad",
    internal ? `${internal} link${internal === 1 ? "" : "s"} to this site${external ? `, ${external} to other sites` : ""}.` : "Link to related pages, e.g. /used-cars-knoxville or /get-qualified."
  );

  const mdImgs = [...p.body.matchAll(/!\[([^\]]*)\]\([^)]*\)/g)].map((m) => m[1].trim());
  const htmlImgs = [...p.body.matchAll(/<img\b[^>]*>/gi)].map((m) => /\balt\s*=\s*"([^"]*)"/i.exec(m[0])?.[1]?.trim() ?? "");
  const imgs = [...mdImgs, ...htmlImgs];
  const noAlt = imgs.filter((a) => !a).length;
  if (imgs.length) add("img-alt", "Photo descriptions", noAlt ? "warn" : "good", noAlt ? `${noAlt} of ${imgs.length} photos have no description (alt text).` : `All ${imgs.length} photos have a description.`);

  add(
    "cover",
    "Cover photo",
    p.hasCover ? (p.coverAlt.trim() ? "good" : "warn") : "warn",
    p.hasCover ? (p.coverAlt.trim() ? "Used as the image when the post is shared." : "Add a photo description (alt text).") : "Add a cover. It becomes the picture when the post is shared on Facebook or in texts."
  );

  const weight: Record<SeoStatus, number> = { good: 1, warn: 0.5, bad: 0 };
  const score = items.length ? Math.round((items.reduce((n, i) => n + weight[i.status], 0) / items.length) * 100) : 0;
  return { score, items, words, readMinutes: Math.max(1, Math.round(words / 220)), keywordCount, density };
}
