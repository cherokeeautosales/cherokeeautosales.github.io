// Dashboard preferences, kept in this browser only (localStorage). Nothing here is sent anywhere.
import { useEffect, useState } from "react";

export type ThemePref = "system" | "light" | "dark";
export type ColumnKey = "stock" | "vin" | "price" | "mileage" | "date" | "photos";

export interface Prefs {
  theme: ThemePref;
  density: "comfortable" | "compact";
  pageSize: number; // 0 = all
  collapsed: boolean;
  columns: Record<ColumnKey, boolean>;
}

export const COLUMN_LABELS: Record<ColumnKey, string> = {
  stock: "Stock #",
  vin: "VIN",
  price: "Price",
  mileage: "Mileage",
  date: "Date",
  photos: "Photos",
};

export const DEFAULT_PREFS: Prefs = {
  theme: "system",
  density: "comfortable",
  pageSize: 25,
  collapsed: false,
  columns: { stock: true, vin: true, price: true, mileage: false, date: true, photos: false },
};

const KEY = "cherokee-dash-prefs";

function read(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { ...DEFAULT_PREFS, ...raw, columns: { ...DEFAULT_PREFS.columns, ...(raw.columns || {}) } };
  } catch {
    return DEFAULT_PREFS;
  }
}

const systemDark = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(read);
  const [sysDark, setSysDark] = useState(systemDark);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {}
  }, [prefs]);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const on = () => setSysDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const resolvedTheme: "light" | "dark" = prefs.theme === "system" ? (sysDark ? "dark" : "light") : prefs.theme;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.dataset.density = prefs.density;
  }, [resolvedTheme, prefs.density]);

  const update = (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch }));
  return { prefs, update, resolvedTheme };
}
