/**
 * Site motion runtime (styles live in src/styles/motion.scss).
 *
 * - Scroll reveals: one IntersectionObserver adds `.is-in` once per element.
 * - Count-up numbers: [data-count] animates to the number already in the HTML.
 * - Pointer effects: [data-tilt] and [data-magnetic], mouse/trackpad only.
 * - Back-to-top button and, on blog posts, a reading progress bar.
 *
 * Everything is progressive enhancement: without this script the page is
 * complete and fully visible (Head.astro drops `html.motion` after 3s).
 */

declare global {
  interface Window {
    __motionReady?: boolean;
  }
}
window.__motionReady = true;

const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const motionOn = () => root.classList.contains("motion") && !reduce.matches;

// Keep in sync with the target lists at the top of motion.scss.
const REVEAL =
  "[data-reveal], .section-head, .split > *, .cta-band, .reviews__track, .reviews__cta, .nf__inner > *";
const GROUP = ".grid, .check-list, .faq, .steps, [data-stagger]";

/* ---------------- Scroll reveals ---------------- */
function initReveals() {
  const reveal = Array.from(document.querySelectorAll<HTMLElement>(REVEAL));
  const groups = Array.from(document.querySelectorAll<HTMLElement>(GROUP));
  const all = [...reveal, ...groups];

  const show = (el: HTMLElement) => {
    el.classList.add("is-in");
    if (el.matches(GROUP)) {
      // After the stagger finishes, let hovers respond without the entrance delay.
      const n = Math.min(el.children.length, 12);
      window.setTimeout(() => el.classList.add("is-done"), 750 + n * 80);
    }
  };

  if (!motionOn() || !("IntersectionObserver" in window)) {
    all.forEach((el) => el.classList.add("is-in", "is-done"));
    return;
  }

  const pending = new Set(all);
  const revealOne = (el: HTMLElement) => {
    if (!pending.delete(el)) return;
    show(el);
    io.unobserve(el);
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        // Reveal on entry, and also anything that is already above the viewport
        // (restored scroll position, anchor jumps).
        if (e.isIntersecting || e.boundingClientRect.bottom < 0) revealOne(e.target as HTMLElement);
      }
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.12 }
  );
  all.forEach((el) => io.observe(el));

  // A fast fling can carry an element past the viewport between two frames, so the
  // observer never sees it intersect. Sweep for anything already scrolled past.
  let sweepQueued = false;
  const sweep = () => {
    sweepQueued = false;
    const limit = window.innerHeight * 0.9;
    pending.forEach((el) => {
      if (el.getBoundingClientRect().top < limit) revealOne(el);
    });
    if (!pending.size) window.removeEventListener("scroll", onScroll);
  };
  const onScroll = () => {
    if (sweepQueued) return;
    sweepQueued = true;
    window.setTimeout(() => requestAnimationFrame(sweep), 200);
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  // If the visitor switches reduced motion on mid-visit, reveal everything at once.
  reduce.addEventListener?.("change", () => {
    if (reduce.matches) {
      root.classList.remove("motion");
      all.forEach((el) => el.classList.add("is-in", "is-done"));
    }
  });
}

/* ---------------- Count-up numbers ---------------- */
function initCounters() {
  const els = Array.from(document.querySelectorAll<HTMLElement>("[data-count]"));
  if (!els.length || !motionOn() || !("IntersectionObserver" in window)) return;

  const run = (el: HTMLElement) => {
    const original = el.textContent ?? "";
    const target = Number(original.replace(/[^\d.]/g, ""));
    if (!Number.isFinite(target) || target <= 0) return;
    const from = Number(el.dataset.countFrom ?? 0);
    const useGrouping = /,/.test(original);
    const fmt = (v: number) => Math.round(v).toLocaleString("en-US", { useGrouping });
    const dur = 1200;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt(from + (target - from) * eased);
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = original; // end on the exact original text
    };
    // Reserve the final width so the count never nudges the layout.
    el.style.display = "inline-block";
    el.style.minWidth = `${el.getBoundingClientRect().width}px`;
    el.style.fontVariantNumeric = "tabular-nums";
    requestAnimationFrame(step);
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        run(e.target as HTMLElement);
        io.unobserve(e.target);
      }
    },
    { threshold: 0.6 }
  );
  els.forEach((el) => io.observe(el));
}

/* ---------------- Tilt and magnetic (fine pointers only) ---------------- */
function initPointerEffects() {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches || !motionOn()) return;

  document.querySelectorAll<HTMLElement>("[data-tilt]").forEach((el) => {
    const max = Number(el.dataset.tilt) || 5;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.classList.add("is-tilting");
      el.style.setProperty("--tilt-x", `${(-y * max).toFixed(2)}deg`);
      el.style.setProperty("--tilt-y", `${(x * max).toFixed(2)}deg`);
    });
    el.addEventListener("pointerleave", () => {
      el.classList.remove("is-tilting");
      el.style.removeProperty("--tilt-x");
      el.style.removeProperty("--tilt-y");
    });
  });

  document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
    const pull = Number(el.dataset.magnetic) || 6;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      el.style.setProperty("--mag-x", `${(x * pull).toFixed(1)}px`);
      el.style.setProperty("--mag-y", `${(y * pull * 0.6).toFixed(1)}px`);
    });
    el.addEventListener("pointerleave", () => {
      el.style.removeProperty("--mag-x");
      el.style.removeProperty("--mag-y");
    });
  });
}

/* ---------------- Back to top + reading progress ---------------- */
function initScrollChrome() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "to-top";
  btn.setAttribute("aria-label", "Back to top");
  btn.tabIndex = -1; // focusable only while shown
  btn.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
    document.querySelector<HTMLElement>(".site-header a")?.focus({ preventScroll: true });
  });
  document.body.append(btn);

  const article = document.querySelector<HTMLElement>(".post > article");
  let bar: HTMLElement | null = null;
  if (article) {
    bar = document.createElement("div");
    bar.className = "read-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.append(bar);
  }

  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const shown = y > Math.max(700, window.innerHeight);
    btn.classList.toggle("is-shown", shown);
    btn.tabIndex = shown ? 0 : -1;
    if (bar && article) {
      const r = article.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      bar.style.setProperty("--p", p.toFixed(4));
    }
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true }
  );
  update();
}

initReveals();
initCounters();
initPointerEffects();
initScrollChrome();

export {};
