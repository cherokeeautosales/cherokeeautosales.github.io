import type { CarProps } from "./CarCard";

export const titleOf = (v: Partial<CarProps>) => [v.year, v.make, v.model].filter(Boolean).join(" ") || "Untitled vehicle";

/** Price as a number (the field is free text, e.g. "7990" or "$7,990"); 0 when missing. */
export const priceOf = (v?: string) => {
  const n = Number(String(v ?? "").replace(/[^\d.]/g, ""));
  return v && Number.isFinite(n) && n > 0 ? n : 0;
};

export const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const money = (v?: string) => {
  const n = priceOf(v);
  return n ? usd(n) : "";
};

/** Mileage as a number ("128,400" → 128400); null when it can't be read. */
export const milesOf = (v?: string) => {
  const t = String(v ?? "").toLowerCase().replace(/[, ]/g, "");
  if (!t) return null;
  const k = /^(\d+(?:\.\d+)?)k/.exec(t);
  if (k) return Math.round(Number(k[1]) * 1000);
  const n = Number(t.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && /\d/.test(t) ? n : null;
};

/** The "date" field is free text; only dates the browser can read are used. */
export const parseDate = (s?: string) => {
  if (!s) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s.trim());
  const d = iso ? new Date(+iso[1], +iso[2] - 1, +iso[3]) : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export const imagesOf = (v: CarProps) => v.images ?? (v.image ? [v.image] : []);
