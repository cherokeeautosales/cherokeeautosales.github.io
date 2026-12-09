// Audit trail persisted in localStorage (ring buffer, max 200 entries).
// Never stores passwords, tokens, or sensitive credentials.

export type AuditCategory = "vehicle" | "blog" | "auth" | "system";

export interface AuditEntry {
  id: string;
  ts: string;
  category: AuditCategory;
  action: string;
  detail: string;
  actor: string;
}

const KEY = "cherokee-dash-audit-log";
const MAX_ENTRIES = 200;

export function readAuditLog(): AuditEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAuditLog(
  entry: Omit<AuditEntry, "id" | "ts">
): AuditEntry[] {
  const next: AuditEntry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    ...entry,
  };
  const updated = [next, ...readAuditLog()].slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(KEY, JSON.stringify(updated));
  } catch {}
  return updated;
}

export function clearAuditLog(): AuditEntry[] {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  return [];
}

export function formatAuditTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
