// Public, read-only access to the "vehicles" Firestore collection managed from /dashboard.
// Uses the Firestore *Lite* SDK (REST, no realtime listeners), much smaller than the
// full SDK, which only the dashboard needs.
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where, limit, doc, getDoc } from "firebase/firestore/lite";
import { firebaseConfig } from "../../key.js";

export interface Vehicle {
  year: string;
  make: string;
  model: string;
  mileage: string;
  color: string;
  image: string;
  link?: string;
  vin: string;
  stockNumber?: string;
  cost: string;
  date: string;
  filePath?: string;
  images: string[];
  filePaths?: string[];
  primaryImageIndex: number;
  slug: string;
  order: number;
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app);
const COLLECTION = "vehicles";

/** djb2-style hash, kept identical to the original so existing /vehicle#<hash> links still resolve. */
export function computeHash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
  return (h >>> 0).toString(36);
}

const hashOf = (v: any) =>
  computeHash([v.year, v.make, v.model, v.vin, v.mileage, v.color, v.cost, v.date].map((x) => String(x ?? "")).join("|"));

export function normalize(v: any, idx = 0): Vehicle {
  const images: string[] = Array.isArray(v.images) ? v.images.filter(Boolean) : v.image ? [v.image] : [];
  return {
    ...v,
    images,
    primaryImageIndex: typeof v.primaryImageIndex === "number" ? v.primaryImageIndex : 0,
    // Same precedence as the original card component: stock number, then slug, then hash.
    slug: (v.stockNumber && String(v.stockNumber).trim()) || (v.slug && String(v.slug)) || hashOf(v),
    order: typeof v.order === "number" ? v.order : idx,
  };
}

const CACHE_KEY = "cherokee-vehicles-v1";
const CACHE_TTL_MS = 3 * 60 * 1000;
let memCache: { ts: number; data: Vehicle[] } | null = null;

export function getCachedVehicles(): Vehicle[] | null {
  if (memCache && Date.now() - memCache.ts < CACHE_TTL_MS) return memCache.data;
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (raw && Array.isArray(raw.data) && Date.now() - raw.ts < CACHE_TTL_MS) {
      memCache = raw;
      return raw.data;
    }
  } catch {}
  return null;
}

function saveVehiclesCache(data: Vehicle[]) {
  const entry = { ts: Date.now(), data };
  memCache = entry;
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {}
}

export async function fetchVehicles(): Promise<Vehicle[]> {
  const snap = await getDocs(collection(db, COLLECTION));
  const list = snap.docs
    .map((d, i) => normalize(d.data(), i))
    .sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER));
  saveVehiclesCache(list);
  return list;
}

/** Build-time safe fetch with timeout so static generation pre-renders real vehicles without hanging. */
export async function fetchVehiclesSafe(timeoutMs = 8000): Promise<Vehicle[]> {
  try {
    return await Promise.race([
      fetchVehicles(),
      new Promise<Vehicle[]>((resolve) => setTimeout(() => resolve([]), timeoutMs)),
    ]);
  } catch {
    return [];
  }
}

/** Resolve a vehicle from a /vehicle#<id> link: stock number, slug, VIN (doc id), then hash. */
export async function fetchVehicleById(id: string): Promise<Vehicle | null> {
  const col = collection(db, COLLECTION);
  const byStock = await getDocs(query(col, where("stockNumber", "==", id), limit(1)));
  if (!byStock.empty) return normalize(byStock.docs[0].data());

  const bySlug = await getDocs(query(col, where("slug", "==", id), limit(1)));
  if (!bySlug.empty) return normalize(bySlug.docs[0].data());

  const byVin = await getDoc(doc(db, COLLECTION, id));
  if (byVin.exists()) return normalize(byVin.data());

  const all = await getDocs(col);
  const match = all.docs.find((d) => hashOf(d.data()) === id);
  return match ? normalize(match.data()) : null;
}

export const primaryImage = (v: Vehicle) =>
  v.images.length ? v.images[Math.max(0, Math.min(v.primaryImageIndex, v.images.length - 1))] : v.image;

export function priceValue(cost: string): number | undefined {
  const n = parseInt(String(cost ?? "").replace(/[^\d]/g, ""), 10);
  // Existing business rule: hide zero/invalid prices and values over $50,000 ("Call for price").
  if (isNaN(n) || n <= 0 || n > 50000) return undefined;
  return n;
}

export function formatMoney(cost: string): string | undefined {
  const n = priceValue(cost);
  return n === undefined ? undefined : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export function mileageValue(m: string): number | undefined {
  const n = parseInt(String(m ?? "").replace(/[^\d]/g, ""), 10);
  return isNaN(n) ? undefined : n;
}

export function formatMiles(m: string) {
  const n = mileageValue(m);
  return n === undefined ? m : `${n.toLocaleString()} mi`;
}

export const titleOf = (v: Pick<Vehicle, "year" | "make" | "model">) =>
  // Upper-case like the original cards: title-casing would mangle makes such as "BMW" or "GMC".
  [v.year, v.make, v.model].map((x) => String(x ?? "").trim()).filter(Boolean).join(" ").toUpperCase();

export const detailUrl = (v: Vehicle) => `/vehicle#${encodeURIComponent(v.slug)}`;

/**
 * Vehicle photos are uploaded as full-size phone pictures (often 4032x3024, 3-6 MB each).
 * Serve a resized WebP copy through wsrv.nl, a free image CDN that resizes, fixes rotation and
 * caches each photo; the original stays the fallback if the resizer is ever unreachable.
 * Permanent fix: install Firebase's "Resize Images" extension so thumbnails exist in Storage.
 */
export function sizedImage(src: string, width: number): string {
  if (!/^https:\/\/firebasestorage\.googleapis\.com\//.test(src)) return src;
  return `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=${width}&output=webp&q=74&we`;
}
export const sizedSrcSet = (src: string, widths: number[]) =>
  /^https:\/\/firebasestorage\.googleapis\.com\//.test(src)
    ? widths.map((w) => `${sizedImage(src, w)} ${w}w`).join(", ")
    : undefined;
