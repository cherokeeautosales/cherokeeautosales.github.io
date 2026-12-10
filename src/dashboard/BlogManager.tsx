import React, { useEffect, useMemo, useRef, useState } from "react";
import { collection, deleteDoc, doc, getDocs, setDoc } from "firebase/firestore";
import { deleteObject, getDownloadURL, ref } from "firebase/storage";
import {
  FaArrowLeft,
  FaBold,
  FaCheckCircle,
  FaCloudUploadAlt,
  FaExclamationCircle,
  FaTimesCircle,
  FaExternalLinkAlt,
  FaHeading,
  FaImage,
  FaItalic,
  FaLink,
  FaListOl,
  FaListUl,
  FaPen,
  FaPlus,
  FaSearch,
  FaTable,
  FaTrashAlt,
} from "react-icons/fa";
import { usesSourceCover } from "../lib/blogCover";
import { shrinkImage } from "./images";
import { miniMarkdown } from "./miniMarkdown";
import { analyzeSeo, seoTitleOf, type SeoStatus } from "./seoCheck";

const SEO_ICON: Record<SeoStatus, React.ReactNode> = {
  good: <FaCheckCircle aria-hidden="true" />,
  warn: <FaExclamationCircle aria-hidden="true" />,
  bad: <FaTimesCircle aria-hidden="true" />,
};

/** Firestore "posts" document. Read at build time by src/lib/posts.ts. */
export interface PostDoc {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  body: string;
  cover: string;
  coverPath: string;
  coverAlt: string;
  pubDate: string; // YYYY-MM-DD
  status: "draft" | "published";
  updatedAt: string;
  publishedAt?: string; // first time it was published; the URL is locked after that
  /** Edited copy of an article that lives in src/content/blog (same slug). */
  overridesFile?: boolean;
  coverFromSource?: boolean;
  /** Legacy cover selection; never used as a URL. */
  coverBase?: string;
  icon?: string;
  /** Dashboard-only: the phrase the SEO checklist checks against. Not shown on the website. */
  focusKeyword?: string;
}
/** `original`: an article from src/content/blog with no dashboard edit yet. */
export type Row = PostDoc & { id: string; original?: boolean };

/** Entry of /blog-source.json (built from src/content/blog). */
export interface SourcePost {
  slug: string;
  title: string;
  description: string;
  metaTitle: string;
  icon: string;
  coverPreview: string;
  coverAlt: string;
  pubDate: string;
  body: string;
}

export const fromSource = (p: SourcePost): Row => ({
  id: `file-${p.slug}`,
  slug: p.slug,
  title: p.title,
  metaTitle: p.metaTitle,
  description: p.description,
  body: p.body,
  cover: "",
  coverPath: "",
  coverFromSource: !!p.coverPreview,
  coverAlt: p.coverAlt,
  icon: p.icon,
  pubDate: p.pubDate,
  status: "draft",
  updatedAt: "",
  publishedAt: "original",
  overridesFile: true,
  original: true,
});

interface Props {
  db: any;
  storage: any;
  uploadFile: (r: any, file: Blob, meta?: any) => Promise<any>;
  notify: (text: string, kind?: "ok" | "error") => void;
  onDirtyChange: (dirty: boolean) => void;
  /** From the dashboard search / quick actions: open a post by slug, or start a new one. `n` makes repeats count. */
  command?: { kind: "open"; slug: string; n: number } | { kind: "new"; n: number } | null;
  /** Called after posts are saved or deleted, so the overview counts stay current. */
  onChange?: () => void;
}

const LIVE_NOTE = "The website checks for new and changed posts every hour, so it can take up to an hour to show.";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");

export const emptyPost = (): Row => ({
  id: `post-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  slug: "",
  title: "",
  metaTitle: "",
  description: "",
  body: "",
  cover: "",
  coverPath: "",
  coverAlt: "",
  pubDate: today(),
  status: "draft",
  updatedAt: "",
});

const fields: (keyof PostDoc)[] = ["slug", "title", "metaTitle", "description", "body", "cover", "coverFromSource", "coverAlt", "pubDate", "focusKeyword"];

export type Status = "draft" | "scheduled" | "published" | "original" | "edited" | "editing";
export const statusOf = (p: Row): Status => {
  if (p.original) return "original";
  if (p.overridesFile) return p.status === "published" ? "edited" : "editing";
  return p.status !== "published" ? "draft" : (p.pubDate || "") > today() ? "scheduled" : "published";
};
export const STATUS_LABEL: Record<Status, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  published: "Published",
  original: "On website",
  edited: "Published (edited)",
  editing: "Edit not published",
};
export const STATUS_CLASS: Record<Status, string> = {
  draft: "draft",
  scheduled: "scheduled",
  published: "published",
  original: "published",
  edited: "published",
  editing: "draft",
};

const fmtDate = (d: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
};

export default function BlogManager({ db, storage, uploadFile, notify, onDirtyChange, command, onChange }: Props) {
  const [posts, setPosts] = useState<Row[] | null>(null);
  const [sources, setSources] = useState<SourcePost[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [draft, setDraft] = useState<Row | null>(null);
  const [saved, setSaved] = useState<Row | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [busy, setBusy] = useState("");
  const [slugTakenOnSite, setSlugTakenOnSite] = useState(false);
  const [blogQuery, setBlogQuery] = useState("");
  const [blogFilter, setBlogFilter] = useState<"all" | "live" | "draft" | "scheduled">("all");
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoadError(false);
    try {
      const snap = await getDocs(collection(db, "posts"));
      const rows = snap.docs.map((d: any) => ({ ...(emptyPost() as Row), ...d.data(), id: d.id }) as Row);
      rows.sort((a: Row, b: Row) => (b.pubDate || "").localeCompare(a.pubDate || "") || b.updatedAt.localeCompare(a.updatedAt));
      setPosts(rows);
    } catch (error) {
      console.error("Load posts error:", error);
      setLoadError(true);
      setPosts([]);
    }
  };
  useEffect(() => {
    load();
    fetch("/blog-source.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: SourcePost[]) => setSources(Array.isArray(list) ? list : []))
      .catch(() => setSources([]));
  }, []);

  const coverSrc = (post: PostDoc) => post.cover || (usesSourceCover(post)
    ? sources?.find((source) => source.slug === post.slug)?.coverPreview ?? ""
    : "");

  // Dashboard posts plus original articles that have no dashboard edit yet.
  const rows: Row[] | null =
    posts === null
      ? null
      : [
          ...posts,
          ...(sources ?? [])
            .filter((src) => !posts.some((p) => p.overridesFile && p.slug === src.slug))
            .map(fromSource),
        ].sort((a, b) => (b.pubDate || "").localeCompare(a.pubDate || "") || a.title.localeCompare(b.title));

  const dirty = !!draft && !!saved && fields.some((k) => (draft[k] ?? "") !== (saved[k] ?? ""));
  useEffect(() => onDirtyChange(dirty), [dirty]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const slugLocked = !!saved?.publishedAt;
  const slugError = useMemo(() => {
    if (!draft) return "";
    // A locked address is already live (older ones may contain "_"): never block saving it.
    if (slugLocked && draft.slug) return "";
    if (!draft.slug) return "Add a web address.";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug)) return "Use lowercase letters, numbers and dashes only.";
    if (posts?.some((p) => p.id !== draft.id && p.slug === draft.slug)) return "Another dashboard post already uses this address.";
    if (slugTakenOnSite) return "An article on the website already uses this address.";
    return "";
  }, [draft?.slug, draft?.id, posts, slugTakenOnSite, slugLocked]);

  // Check that /blog/<slug> is not already an article on the website (file-based posts).
  useEffect(() => {
    setSlugTakenOnSite(false);
    if (!draft?.slug || slugLocked || !/^[a-z0-9-]+$/.test(draft.slug)) return;
    if (saved?.status === "published" && saved.slug === draft.slug) return;
    const ctl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`/blog/${draft.slug}`, { method: "HEAD", signal: ctl.signal, cache: "no-store" });
        setSlugTakenOnSite(res.ok);
      } catch {}
    }, 400);
    return () => {
      ctl.abort();
      window.clearTimeout(t);
    };
  }, [draft?.slug]);

  const open = (row: Row) => {
    setDraft({ ...row });
    setSaved({ ...row });
    setSlugTouched(!!row.slug);
    setTab("write");
    window.scrollTo({ top: 0 });
  };
  // Search result or "New post" quick action from the dashboard header.
  const handled = useRef(0);
  useEffect(() => {
    if (!command || command.n === handled.current) return;
    if (command.kind === "new") {
      handled.current = command.n;
      if (dirty && !window.confirm("You have unsaved changes. Discard them?")) return;
      open(emptyPost());
      return;
    }
    if (!rows || sources === null) return; // wait until the list has loaded
    handled.current = command.n;
    const row = rows.find((r) => r.slug === command.slug);
    if (!row) return notify("That post could not be found.", "error");
    if (draft?.id === row.id) return;
    if (dirty && !window.confirm("You have unsaved changes. Discard them?")) return;
    open(row);
  }, [command, rows === null, sources === null]);

  const close = () => {
    if (dirty && !window.confirm("You have unsaved changes. Discard them?")) return;
    setDraft(null);
    setSaved(null);
  };

  const set = <K extends keyof Row>(key: K, value: Row[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d));

  const onTitle = (title: string) =>
    setDraft((d) => (d ? { ...d, title, slug: slugTouched || slugLocked ? d.slug : slugify(title) } : d));

  const persist = async (status: PostDoc["status"], message: string) => {
    if (!draft) return;
    if (status === "published") {
      const missing = [!draft.title && "a title", !draft.description && "a description", !draft.body.trim() && "the article text"].filter(Boolean);
      if (missing.length) {
        const list = missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}` : missing[0];
        return notify(`Add ${list} before publishing.`, "error");
      }
      if (slugError) return notify(slugError, "error");
      // Newly uploaded covers need a description; older articles fall back to their title.
      if (draft.cover && !draft.coverAlt.trim()) return notify("Describe the cover photo (alt text) before publishing.", "error");
    } else if (draft.slug && slugError && !slugLocked) {
      return notify(slugError, "error");
    }
    setBusy("save");
    try {
      const now = new Date().toISOString();
      const { id, original: _original, coverBase: _legacyCoverBase, ...rest } = draft;
      const data: PostDoc = {
        ...rest,
        coverFromSource: usesSourceCover(draft),
        title: rest.title.trim(),
        metaTitle: rest.metaTitle.trim(),
        description: rest.description.trim(),
        coverAlt: rest.coverAlt.trim(),
        focusKeyword: (rest.focusKeyword ?? "").trim(),
        slug: rest.slug || slugify(rest.title) || id,
        pubDate: rest.overridesFile ? rest.pubDate : rest.pubDate || today(),
        status,
        updatedAt: now,
        ...(status === "published" && !rest.publishedAt ? { publishedAt: now } : {}),
      };
      await setDoc(doc(db, "posts", id), data);
      const row = { ...data, id } as Row;
      setDraft(row);
      setSaved(row);
      setPosts((list) => {
        const others = (list ?? []).filter((p) => p.id !== id);
        return [row, ...others].sort((a, b) => (b.pubDate || "").localeCompare(a.pubDate || ""));
      });
      notify(message);
      onChange?.();
    } catch (error) {
      console.error("Save post error:", error);
      notify("Could not save the post. Nothing was changed; please try again.", "error");
    } finally {
      setBusy("");
    }
  };

  const remove = async (row: Row) => {
    const question = row.overridesFile
      ? `Discard your edits to "${row.title}"?\n\nThe original article stays on the website${row.status === "published" ? " and replaces your edited version at the next update" : ""}.`
      : `Delete "${row.title || "Untitled"}"?\n\nIt will be removed from the dashboard${row.status === "published" ? " and from the website at the next update" : ""}. This cannot be undone.`;
    if (!window.confirm(question)) return;
    setBusy(row.id);
    try {
      await deleteDoc(doc(db, "posts", row.id));
      if (row.coverPath) {
        try {
          await deleteObject(ref(storage, row.coverPath));
        } catch {}
      }
      setPosts((list) => (list ?? []).filter((p) => p.id !== row.id));
      if (draft?.id === row.id) {
        setDraft(null);
        setSaved(null);
      }
      notify(row.overridesFile ? "Edits discarded. The original article is back in the list." : "Post deleted.");
      onChange?.();
    } catch (error) {
      console.error("Delete post error:", error);
      notify("Could not delete the post. Please try again.", "error");
    } finally {
      setBusy("");
    }
  };

  const upload = async (file: File) => {
    const small = await shrinkImage(file);
    const path = `blogImages/${draft!.id}/${Date.now()}_${small.name.replace(/[^\w.-]+/g, "-")}`;
    const r = ref(storage, path);
    await uploadFile(r, small, { contentType: small.type || "image/jpeg" });
    return { url: await getDownloadURL(r), path };
  };

  const onCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !draft) return;
    setBusy("cover");
    try {
      const { url, path } = await upload(file);
      setDraft((d) => (d ? { ...d, cover: url, coverPath: path, coverFromSource: false } : d));
    } catch (error) {
      console.error(error);
      notify("Could not upload the photo. Please try again.", "error");
    } finally {
      setBusy("");
    }
  };

  // Toolbar: wrap the selection or insert a snippet at the cursor.
  const insert = (before: string, after = "", placeholder = "") => {
    const ta = bodyRef.current;
    if (!ta || !draft) return;
    const { selectionStart: a, selectionEnd: b, value } = ta;
    const sel = value.slice(a, b) || placeholder;
    const next = value.slice(0, a) + before + sel + after + value.slice(b);
    set("body", next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(a + before.length, a + before.length + sel.length);
    });
  };
  const lineStart = (prefix: string, placeholder: string) => {
    const ta = bodyRef.current;
    if (!ta) return;
    const atLineStart = ta.selectionStart === 0 || ta.value[ta.selectionStart - 1] === "\n";
    insert(`${atLineStart ? "" : "\n\n"}${prefix}`, "", placeholder);
  };
  const onInlineImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const alt = window.prompt("Describe this photo for people who can't see it (alt text):", "") ?? "";
    setBusy("image");
    try {
      const { url } = await upload(file);
      insert(`\n\n![${alt.replace(/[\[\]]/g, "")}](${url})\n\n`);
    } catch (error) {
      console.error(error);
      notify("Could not upload the photo. Please try again.", "error");
    } finally {
      setBusy("");
    }
  };

  /* ---------------- Editor ---------------- */
  if (draft) {
    const status = statusOf(saved?.updatedAt ? { ...draft, original: false } : draft);
    const wasSaved = !!saved?.updatedAt;
    const isLive = saved?.status === "published" || !!draft.original;
    const isOverride = !!draft.overridesFile;
    const seoTitle = seoTitleOf(draft.title, draft.metaTitle);
    const seo = analyzeSeo({ ...draft, hasCover: !!coverSrc(draft) });
    const seoLevel: SeoStatus = seo.score >= 80 ? "good" : seo.score >= 50 ? "warn" : "bad";
    const shareImg = coverSrc(draft) || (/!\[[^\]]*\]\(([^)\s]+)\)/.exec(draft.body)?.[1] ?? "");
    return (
      <div className="blog-editor">
        <div className="blog-editor__bar">
          <button type="button" className="btn btn--light btn--sm" onClick={close}>
            <FaArrowLeft aria-hidden="true" /> All posts
          </button>
          <span className={`pill pill--${STATUS_CLASS[status]}`}>
            {status === "scheduled" ? `Scheduled for ${fmtDate(draft.pubDate)}` : STATUS_LABEL[status]}
          </span>
          {dirty && <span className="muted small">Unsaved changes</span>}
          <span className="blog-editor__spacer" />
          {isLive && (
            <a className="btn btn--outline btn--sm" href={`/blog/${draft.slug}`} target="_blank" rel="noopener">
              <FaExternalLinkAlt aria-hidden="true" /> View
            </a>
          )}
          {isOverride ? (
            <>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                disabled={!!busy || (wasSaved && !dirty && saved?.status === "draft")}
                onClick={() => persist("draft", "Edit saved but not published. The original article is still on the website.")}
              >
                {busy === "save" ? "Saving…" : "Save without publishing"}
              </button>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                disabled={!!busy || (wasSaved && !dirty && saved?.status === "published")}
                onClick={() => persist("published", `Changes published. ${LIVE_NOTE}`)}
              >
                Publish changes
              </button>
            </>
          ) : isLive ? (
            <>
              <button type="button" className="btn btn--light btn--sm" disabled={!!busy} onClick={() => persist("draft", `Unpublished. ${LIVE_NOTE}`)}>
                Unpublish
              </button>
              <button type="button" className="btn btn--primary btn--sm" disabled={!!busy || !dirty} onClick={() => persist("published", `Saved. ${LIVE_NOTE}`)}>
                {busy === "save" ? "Saving…" : "Save changes"}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--outline btn--sm" disabled={!!busy || (wasSaved && !dirty)} onClick={() => persist("draft", "Draft saved. It is not on the website.")}>
                {busy === "save" ? "Saving…" : "Save draft"}
              </button>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                disabled={!!busy}
                onClick={() =>
                  persist(
                    "published",
                    draft.pubDate > today() ? `Scheduled. It will appear on ${fmtDate(draft.pubDate)}.` : `Published. ${LIVE_NOTE}`
                  )
                }
              >
                {draft.pubDate > today() ? "Schedule" : "Publish"}
              </button>
            </>
          )}
        </div>

        {isOverride && (
          <p className="blog-editor__note">
            {draft.original
              ? "This article is already on the website. Your changes replace it once you publish them; the original is kept, so you can always go back."
              : "Edited version of an original article. Discarding the edit brings the original back."}
          </p>
        )}
        <div className="blog-editor__grid">
          <div className="blog-editor__main">
            <label className="field">
              <span className="field__label">Title</span>
              <input type="text" className="input--title" value={draft.title} onChange={(e) => onTitle(e.target.value)} placeholder="e.g. 5 things to check before buying a used car" />
            </label>

            <div className="field">
              <span className="field__label">Article</span>
              <div className="md-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={tab === "write"} className={tab === "write" ? "is-on" : ""} onClick={() => setTab("write")}>
                  Write
                </button>
                <button type="button" role="tab" aria-selected={tab === "preview"} className={tab === "preview" ? "is-on" : ""} onClick={() => setTab("preview")}>
                  Preview
                </button>
              </div>
              {tab === "write" ? (
                <div className="md-box">
                  <div className="md-toolbar" role="toolbar" aria-label="Formatting">
                    <button type="button" className="icon-btn icon-btn--plain" title="Heading" aria-label="Heading" onClick={() => lineStart("## ", "Heading")}>
                      <FaHeading aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-btn icon-btn--plain md-h3" title="Smaller heading" aria-label="Smaller heading" onClick={() => lineStart("### ", "Smaller heading")}>
                      <FaHeading aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-btn icon-btn--plain" title="Bold" aria-label="Bold" onClick={() => insert("**", "**", "bold text")}>
                      <FaBold aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-btn icon-btn--plain" title="Italic" aria-label="Italic" onClick={() => insert("*", "*", "italic text")}>
                      <FaItalic aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--plain"
                      title="Link"
                      aria-label="Link"
                      onClick={() => {
                        const url = window.prompt("Link address (for pages on this site, start with /, e.g. /used-cars-knoxville):", "/");
                        if (url) insert("[", `](${url.trim()})`, "link text");
                      }}
                    >
                      <FaLink aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-btn icon-btn--plain" title="Bullet list" aria-label="Bullet list" onClick={() => lineStart("- ", "List item")}>
                      <FaListUl aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-btn icon-btn--plain" title="Numbered list" aria-label="Numbered list" onClick={() => lineStart("1. ", "List item")}>
                      <FaListOl aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-btn icon-btn--plain" title="Table" aria-label="Table" onClick={() => lineStart("| Column | Column |\n| --- | --- |\n| ", "Cell | Cell |")}>
                      <FaTable aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-btn icon-btn--plain" title="Photo" aria-label="Insert photo" disabled={busy === "image"} onClick={() => imageInput.current?.click()}>
                      <FaImage aria-hidden="true" />
                    </button>
                    <input ref={imageInput} type="file" accept="image/*" hidden onChange={onInlineImage} />
                    {busy === "image" && <span className="muted small">Uploading…</span>}
                  </div>
                  <textarea
                    ref={bodyRef}
                    className="md-text"
                    value={draft.body}
                    onChange={(e) => set("body", e.target.value)}
                    placeholder={"Write the article here.\n\n## A heading\n\nA paragraph with **bold** text and a [link](/used-cars-knoxville).\n\n- A list item"}
                    spellCheck
                  />
                  <p className="field__hint">
                    Formatting uses Markdown: ## for headings, **bold**, - for lists. HTML is shown as plain text.
                  </p>
                </div>
              ) : (
                <div className="md-preview prose-lite">
                  {draft.title && <h1>{draft.title}</h1>}
                  {draft.body.trim() ? (
                    <div dangerouslySetInnerHTML={{ __html: miniMarkdown(draft.body) }} />
                  ) : (
                    <p className="muted">Nothing written yet.</p>
                  )}
                </div>
              )}
            </div>
          </div>

          <aside className="blog-editor__side">
            <section className="side-card">
              <h2>Publishing</h2>
              <label className="field">
                <span className="field__label">Publish date</span>
                <input type="date" value={draft.pubDate} onChange={(e) => set("pubDate", e.target.value)} />
                <small className="field__hint">Pick a future date to schedule the post.</small>
              </label>
              <label className="field">
                <span className="field__label">Web address</span>
                <div className="slug">
                  <span>/blog/</span>
                  <input
                    type="text"
                    value={draft.slug}
                    disabled={slugLocked}
                    onChange={(e) => {
                      setSlugTouched(true);
                      set("slug", slugify(e.target.value.replace(/\s+/g, "-")) + (e.target.value.endsWith("-") ? "-" : ""));
                    }}
                  />
                </div>
                {slugLocked ? (
                  <small className="field__hint">Locked after publishing so existing links keep working.</small>
                ) : slugError && draft.title ? (
                  <small className="field__warn">{slugError}</small>
                ) : (
                  <small className="field__hint">Made from the title. Keep it short.</small>
                )}
              </label>
            </section>

            <section className="side-card">
              <h2>Cover photo</h2>
              {coverSrc(draft) ? (
                <div className="cover">
                  <img src={coverSrc(draft)} alt="" />
                  <div className="cover__tools">
                    <label className={`btn btn--outline btn--sm${busy === "cover" ? " is-busy" : ""}`}>
                      <input type="file" accept="image/*" hidden onChange={onCover} /> Replace
                    </label>
                    <button type="button" className="btn btn--light btn--sm" onClick={() => setDraft((d) => (d ? { ...d, cover: "", coverPath: "", coverFromSource: false } : d))}>
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <label className={`dropzone${busy === "cover" ? " is-busy" : ""}`}>
                  <input type="file" accept="image/*" onChange={onCover} />
                  <FaCloudUploadAlt aria-hidden="true" />
                  <span>{busy === "cover" ? "Uploading…" : "Choose a wide photo (16:9 looks best)"}</span>
                </label>
              )}
              <label className="field">
                <span className="field__label">Photo description (alt text)</span>
                <input type="text" value={draft.coverAlt} onChange={(e) => set("coverAlt", e.target.value)} placeholder="What the photo shows" />
              </label>
            </section>

            <section className="side-card seo" aria-labelledby="seo-title">
              <div className="seo__head">
                <h2 id="seo-title">SEO</h2>
                <span className={`seo__score seo__score--${seoLevel}`} aria-label={`SEO score ${seo.score} out of 100`}>
                  {seo.score}
                  <small>/100</small>
                </span>
              </div>
              <div className="seo__meter" aria-hidden="true">
                <span className={`seo__fill seo__fill--${seoLevel}`} style={{ width: `${seo.score}%` }} />
              </div>
              <p className="side-note">
                {seo.words.toLocaleString()} words · {seo.readMinutes} min read
                {draft.focusKeyword?.trim() ? ` · keyword used ${seo.keywordCount}×` : ""}
              </p>

              <label className="field">
                <span className="field__label">Focus keyword</span>
                <input
                  type="text"
                  value={draft.focusKeyword ?? ""}
                  onChange={(e) => set("focusKeyword", e.target.value)}
                  placeholder="e.g. buy here pay here Knoxville"
                />
                <small className="field__hint">The phrase you want this post found for. Only used for the checks below; not shown on the site.</small>
              </label>
              <label className="field">
                <span className="field__label">
                  SEO title (optional) <span className={`counter${seoTitle.length > 60 ? " is-over" : ""}`}>{seoTitle.length}/60</span>
                </span>
                <input type="text" value={draft.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} placeholder="Defaults to the title + Cherokee Auto Sales TN" />
                <small className="field__hint">The blue headline in Google and the title when shared.</small>
              </label>
              <label className="field">
                <span className="field__label">
                  Meta description <span className={`counter${draft.description.length > 160 ? " is-over" : ""}`}>{draft.description.length}/160</span>
                </span>
                <textarea rows={3} value={draft.description} onChange={(e) => set("description", e.target.value)} placeholder="One or two sentences that make people want to read it." />
                <small className="field__hint">Also shown under the title at the top of the post.</small>
              </label>

            </section>

            <section className="side-card" aria-labelledby="preview-title">
              <h2 id="preview-title">Search &amp; share preview</h2>
              <p className="seo__label">Google</p>
              <div className="serp" aria-label="How it may look on Google">
                <span className="serp__url">cherokeeautosalestn.com › blog › {draft.slug || "…"}</span>
                <span className="serp__title">{seoTitle || "Post title"}</span>
                <span className="serp__desc">{draft.description || "Description shows here."}</span>
              </div>
              <p className="seo__label">Facebook, Messenger, texts</p>
              <div className="share-card" aria-label="How it may look when shared">
                {shareImg ? <img src={shareImg} alt="" loading="lazy" /> : <span className="share-card__noimg">No image: add a cover photo</span>}
                <span className="share-card__body">
                  <span className="share-card__host">CHEROKEEAUTOSALESTN.COM</span>
                  <span className="share-card__title">{seoTitle || "Post title"}</span>
                  <span className="share-card__desc">{draft.description || "Description shows here."}</span>
                </span>
              </div>
            </section>

            {wasSaved && (
              <button type="button" className="btn btn--light btn--sm danger-link" onClick={() => remove(draft)} disabled={!!busy}>
                <FaTrashAlt aria-hidden="true" /> {isOverride ? "Discard edits, use original" : "Delete this post"}
              </button>
            )}
          </aside>
        </div>
      </div>
    );
  }

  /* ---------------- List ---------------- */
  const bq = blogQuery.trim().toLowerCase();
  const isLiveStatus = (st: Status) => st === "published" || st === "original" || st === "edited";
  const isDraftStatus = (st: Status) => st === "draft" || st === "editing";
  const liveCount = (rows ?? []).filter((r) => isLiveStatus(statusOf(r))).length;
  const draftCount = (rows ?? []).filter((r) => isDraftStatus(statusOf(r))).length;
  const schedCount = (rows ?? []).filter((r) => statusOf(r) === "scheduled").length;
  const filteredRows = (rows ?? []).filter((r) => {
    const st = statusOf(r);
    if (blogFilter === "live" && !isLiveStatus(st)) return false;
    if (blogFilter === "draft" && !isDraftStatus(st)) return false;
    if (blogFilter === "scheduled" && st !== "scheduled") return false;
    return !bq || `${r.title} ${r.slug} ${r.description}`.toLowerCase().includes(bq);
  });

  return (
    <div className="blog-list">
      <div className="page__head">
        <div>
          <h1>
            Blog posts <span className="count">{rows?.length ?? 0}</span>
          </h1>
          <p className="page__sub">
            Every article on the website's blog is listed here and can be edited. {LIVE_NOTE}
          </p>
        </div>
        <div className="page__actions">
          <button type="button" className="btn btn--primary" onClick={() => open(emptyPost())}>
            <FaPlus aria-hidden="true" /> New post
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="chips" role="group" aria-label="Filter posts by status">
          {([
            ["all", "All", rows?.length ?? 0],
            ["live", "Published", liveCount],
            ["draft", "Drafts", draftCount],
            ["scheduled", "Scheduled", schedCount],
          ] as const).map(([key, label, n]) => (
            <button
              key={key}
              type="button"
              className={`chip${blogFilter === key ? " is-on" : ""}`}
              aria-pressed={blogFilter === key}
              onClick={() => setBlogFilter(key)}
            >
              {label} <span>{n}</span>
            </button>
          ))}
        </div>
        <label className="search">
          <FaSearch aria-hidden="true" />
          <span className="sr-only">Search blog posts</span>
          <input
            type="search"
            placeholder="Search post title, slug…"
            value={blogQuery}
            onChange={(e) => setBlogQuery(e.target.value)}
          />
        </label>
      </div>
      {loadError && (
        <div className="alert" role="alert">
          Could not load the posts. Check your connection.
          <button type="button" className="btn btn--outline btn--sm" onClick={load}>
            Try again
          </button>
        </div>
      )}
      <div className="table-card">
        <div className="table-scroll">
        <table className="vtable ptable">
          <thead>
            <tr>
              <th scope="col">Post</th>
              <th scope="col">Status</th>
              <th scope="col">SEO</th>
              <th scope="col">Date</th>
              <th scope="col" className="col-actions">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows === null ? (
              [0, 1].map((i) => (
                <tr key={i} className="vrow vrow--skeleton" aria-hidden="true">
                  <td colSpan={5}>
                    <span />
                  </td>
                </tr>
              ))
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty">
                  {bq || blogFilter !== "all"
                    ? "No posts match that filter."
                    : "No posts yet. Use New post to write the first one."}
                </td>
              </tr>
            ) : (
              filteredRows.map((p) => {
                const st = statusOf(p);
                const thumb = coverSrc(p);
                const score = analyzeSeo({ ...p, hasCover: !!thumb }).score;
                const lvl = score >= 80 ? "good" : score >= 50 ? "warn" : "bad";
                return (
                  <tr key={p.id} className={`vrow${busy === p.id ? " is-busy" : ""}`}>
                    <td className="col-vehicle">
                      <div className="vehicle">
                        <span className="vehicle__img">
                          {thumb ? (
                            <img src={thumb} alt="" loading="lazy" />
                          ) : (
                            <span className="vehicle__nophoto vehicle__nophoto--plain">
                              <FaImage aria-hidden="true" />
                            </span>
                          )}
                        </span>
                        <span className="vehicle__text">
                          <strong>{p.title || "Untitled"}</strong>
                          <small>/blog/{p.slug || "…"}</small>
                        </span>
                      </div>
                    </td>
                    <td data-label="Status">
                      <span className={`pill pill--${STATUS_CLASS[st]}`}>{STATUS_LABEL[st]}</span>
                    </td>
                    <td data-label="SEO">
                      <span className={`seo-badge seo-badge--${lvl}`} title="SEO score out of 100">
                        {SEO_ICON[lvl]} {score}
                      </span>
                    </td>
                    <td data-label="Date">{fmtDate(p.pubDate)}</td>
                    <td className="col-actions">
                      <div className="row-actions">
                        <button type="button" className="btn btn--outline btn--sm" onClick={() => open(p)}>
                          <FaPen aria-hidden="true" /> Edit
                        </button>
                        {(st === "published" || st === "original" || st === "edited" || st === "editing") && (
                          <a className="icon-btn" href={`/blog/${p.slug}`} target="_blank" rel="noopener" title="View on website" aria-label={`View ${p.title} on the website`}>
                            <FaExternalLinkAlt aria-hidden="true" />
                          </a>
                        )}
                        {!p.original && (
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            onClick={() => remove(p)}
                            disabled={!!busy}
                            title={p.overridesFile ? "Discard edits" : "Delete post"}
                            aria-label={p.overridesFile ? `Discard edits to ${p.title}` : `Delete ${p.title}`}
                          >
                            <FaTrashAlt aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
