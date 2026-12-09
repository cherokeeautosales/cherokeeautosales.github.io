import React, { useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import {
  FaDatabase,
  FaFileDownload,
  FaKey,
  FaPalette,
  FaShieldAlt,
  FaTable,
  FaTrashAlt,
} from "react-icons/fa";
import {
  COLUMN_LABELS,
  DEFAULT_PREFS,
  type ColumnKey,
  type Prefs,
  type ThemePref,
} from "./prefs";
import { useFirebase } from "./firebase";

interface SettingsViewProps {
  prefs: Prefs;
  updatePrefs: (patch: Partial<Prefs>) => void;
  userEmail: string;
  vehicleCount: number;
  postCount: number;
  auditCount: number;
  onExportBackup: () => void;
  onClearAuditLog: () => void;
  onNotify: (text: string, kind?: "ok" | "error") => void;
  onLog: (action: string, detail: string) => void;
}

type SettingsTab = "appearance" | "table" | "account" | "system";

export default function SettingsView({
  prefs,
  updatePrefs,
  userEmail,
  vehicleCount,
  postCount,
  auditCount,
  onExportBackup,
  onClearAuditLog,
  onNotify,
  onLog,
}: SettingsViewProps) {
  const { auth } = useFirebase();
  const [tab, setTab] = useState<SettingsTab>("appearance");
  const [sendingReset, setSendingReset] = useState(false);

  const toggleColumn = (key: ColumnKey) => {
    updatePrefs({ columns: { ...prefs.columns, [key]: !prefs.columns[key] } });
  };

  const handlePasswordReset = async () => {
    if (!userEmail) {
      onNotify("No signed-in email found for password reset.", "error");
      return;
    }
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, userEmail);
      onNotify(`Password reset email sent to ${userEmail}.`);
      onLog("Requested password reset", `Sent reset email to ${userEmail}`);
    } catch (error) {
      console.error("Password reset error:", error);
      onNotify("Could not send password reset email. Please try again.", "error");
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="page">
      <div className="page__head">
        <div>
          <h1>Settings & Preferences</h1>
          <p className="page__sub">
            Customize appearance, table columns, account security, and system diagnostics.
          </p>
        </div>
      </div>

      <div className="settings-grid">
        <nav className="settings-nav" aria-label="Settings sections">
          <button
            type="button"
            className={tab === "appearance" ? "is-active" : undefined}
            onClick={() => setTab("appearance")}
          >
            <FaPalette aria-hidden="true" /> Appearance
          </button>
          <button
            type="button"
            className={tab === "table" ? "is-active" : undefined}
            onClick={() => setTab("table")}
          >
            <FaTable aria-hidden="true" /> Table & Display
          </button>
          <button
            type="button"
            className={tab === "account" ? "is-active" : undefined}
            onClick={() => setTab("account")}
          >
            <FaShieldAlt aria-hidden="true" /> Account & Security
          </button>
          <button
            type="button"
            className={tab === "system" ? "is-active" : undefined}
            onClick={() => setTab("system")}
          >
            <FaDatabase aria-hidden="true" /> System & Backup
          </button>
        </nav>

        <div className="settings-section">
          {tab === "appearance" && (
            <section className="panel">
              <div className="panel__head">
                <div>
                  <h2>Appearance</h2>
                  <p className="chart-card__sub">Saved locally in this browser.</p>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-row__info">
                  <strong>Color theme</strong>
                  <small>Choose light mode, dark mode, or match your operating system.</small>
                </div>
                <div className="seg" role="group" aria-label="Theme preference">
                  {(["system", "light", "dark"] as ThemePref[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className="seg-btn"
                      aria-pressed={prefs.theme === t}
                      onClick={() => {
                        updatePrefs({ theme: t });
                        onLog("Updated theme", `Theme set to ${t}`);
                      }}
                    >
                      {t[0].toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-row__info">
                  <strong>Table row density</strong>
                  <small>Compact mode fits more vehicles on screen at once.</small>
                </div>
                <div className="seg" role="group" aria-label="Row density">
                  {(["comfortable", "compact"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      className="seg-btn"
                      aria-pressed={prefs.density === d}
                      onClick={() => updatePrefs({ density: d })}
                    >
                      {d[0].toUpperCase() + d.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-row__info">
                  <strong>Sidebar navigation</strong>
                  <small>Start with a compact icon-only sidebar on desktop.</small>
                </div>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => updatePrefs({ collapsed: !prefs.collapsed })}
                >
                  {prefs.collapsed ? "Expand sidebar" : "Collapse sidebar"}
                </button>
              </div>
            </section>
          )}

          {tab === "table" && (
            <section className="panel">
              <div className="panel__head">
                <div>
                  <h2>Inventory Table Defaults</h2>
                  <p className="chart-card__sub">Control visible columns and pagination size.</p>
                </div>
                <button
                  type="button"
                  className="btn btn--light btn--sm"
                  onClick={() => {
                    updatePrefs({
                      columns: DEFAULT_PREFS.columns,
                      pageSize: DEFAULT_PREFS.pageSize,
                      density: DEFAULT_PREFS.density,
                    });
                    onNotify("Table preferences reset to defaults.");
                  }}
                >
                  Reset defaults
                </button>
              </div>

              <div className="setting-row">
                <div className="setting-row__info">
                  <strong>Rows per page</strong>
                  <small>Number of vehicles shown per page in the inventory table.</small>
                </div>
                <select
                  className="select-sm"
                  aria-label="Rows per page"
                  value={prefs.pageSize}
                  onChange={(e) => updatePrefs({ pageSize: Number(e.target.value) })}
                >
                  <option value={10}>10 rows</option>
                  <option value={25}>25 rows</option>
                  <option value={50}>50 rows</option>
                  <option value={0}>Show all</option>
                </select>
              </div>

              <div style={{ paddingTop: "0.85rem" }}>
                <div className="setting-row__info">
                  <strong>Visible columns</strong>
                  <small>Select which vehicle fields appear in the main inventory table.</small>
                </div>
                <div className="check-grid">
                  {(Object.keys(COLUMN_LABELS) as ColumnKey[]).map((key) => (
                    <label key={key} className="check-pill">
                      <input
                        type="checkbox"
                        checked={prefs.columns[key]}
                        onChange={() => toggleColumn(key)}
                      />
                      <span>{COLUMN_LABELS[key]}</span>
                    </label>
                  ))}
                </div>
              </div>
            </section>
          )}

          {tab === "account" && (
            <section className="panel">
              <div className="panel__head">
                <div>
                  <h2>Account & Security</h2>
                  <p className="chart-card__sub">Authenticated via Firebase Authentication.</p>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-row__info">
                  <strong>Signed-in account</strong>
                  <small>{userEmail || "Staff account"}</small>
                </div>
                <span className="tag tag--ok">Active session</span>
              </div>

              <div className="setting-row">
                <div className="setting-row__info">
                  <strong>Role & access scope</strong>
                  <small>Authorized to manage vehicle inventory, photos, and blog articles.</small>
                </div>
                <span className="tag tag--info">Staff Admin</span>
              </div>

              <div className="setting-row">
                <div className="setting-row__info">
                  <strong>Password reset</strong>
                  <small>Send a secure Firebase password reset link to your email address.</small>
                </div>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  disabled={sendingReset || !userEmail}
                  onClick={handlePasswordReset}
                >
                  <FaKey aria-hidden="true" /> {sendingReset ? "Sending…" : "Send reset email"}
                </button>
              </div>
            </section>
          )}

          {tab === "system" && (
            <section className="panel">
              <div className="panel__head">
                <div>
                  <h2>System & Backup</h2>
                  <p className="chart-card__sub">Live runtime diagnostics and snapshot export.</p>
                </div>
              </div>

              <div className="diag-grid" style={{ marginBottom: "1rem" }}>
                <div className="diag-item">
                  <small>Environment</small>
                  <strong>{__DASH_PREVIEW__ ? "Preview (In-Memory)" : "Production (Firebase)"}</strong>
                </div>
                <div className="diag-item">
                  <small>Vehicles Loaded</small>
                  <strong>{vehicleCount}</strong>
                </div>
                <div className="diag-item">
                  <small>Blog Articles</small>
                  <strong>{postCount}</strong>
                </div>
                <div className="diag-item">
                  <small>Audit Log Entries</small>
                  <strong>{auditCount}</strong>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-row__info">
                  <strong>Download full JSON snapshot</strong>
                  <small>Exports all current vehicles and metadata as a local backup file.</small>
                </div>
                <button type="button" className="btn btn--outline btn--sm" onClick={onExportBackup}>
                  <FaFileDownload aria-hidden="true" /> Download backup
                </button>
              </div>

              <div className="setting-row">
                <div className="setting-row__info">
                  <strong>Clear local activity log</strong>
                  <small>Removes audit entries stored in this browser without affecting inventory.</small>
                </div>
                <button
                  type="button"
                  className="btn btn--light btn--sm danger-link"
                  onClick={onClearAuditLog}
                  disabled={auditCount === 0}
                >
                  <FaTrashAlt aria-hidden="true" /> Clear log
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
