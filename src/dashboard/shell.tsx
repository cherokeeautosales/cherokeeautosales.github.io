// Dashboard frame: collapsible sidebar, sticky topbar, notification center, Ctrl+K search, and confirm modal.
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  FaBars,
  FaBell,
  FaCar,
  FaChartBar,
  FaChartPie,
  FaChevronLeft,
  FaChevronRight,
  FaCog,
  FaCompress,
  FaExpand,
  FaExternalLinkAlt,
  FaHistory,
  FaMoon,
  FaNewspaper,
  FaPlus,
  FaSearch,
  FaSignOutAlt,
  FaSun,
  FaTimes,
  FaUserCircle,
} from "react-icons/fa";

export type View = "overview" | "vehicles" | "blog" | "reports" | "activity" | "settings";

export const VIEW_LABEL: Record<View, string> = {
  overview: "Overview",
  vehicles: "Vehicles",
  blog: "Blog posts",
  reports: "Reports",
  activity: "Activity log",
  settings: "Settings",
};

export const viewFromHash = (h: string): View => {
  const s = (h || "").toLowerCase();
  if (s.includes("blog")) return "blog";
  if (s.includes("reports")) return "reports";
  if (s.includes("activity")) return "activity";
  if (s.includes("settings")) return "settings";
  if (s.includes("vehicles") || s.includes("inventory")) return "vehicles";
  return "overview";
};

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  kind: "warn" | "info";
  onClick: () => void;
}

/* ---------------- Sidebar ---------------- */

type NavItem =
  | { kind: "view"; view: View; icon: React.ReactNode; badge?: number; badgeWarn?: boolean }
  | { kind: "action"; label: string; icon: React.ReactNode; onClick: () => void };

export function Sidebar({
  view,
  go,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
  onAddVehicle,
  onNewPost,
  onLogout,
  vehicleCount,
  postCount,
  todoCount,
}: {
  view: View;
  go: (v: View) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onAddVehicle: () => void;
  onNewPost: () => void;
  onLogout: () => void;
  vehicleCount: number;
  postCount: number;
  todoCount: number;
}) {
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    navRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const groups: { title?: string; items: NavItem[] }[] = [
    {
      title: "Dashboard",
      items: [
        { kind: "view", view: "overview", icon: <FaChartPie />, badge: todoCount || undefined, badgeWarn: todoCount > 0 },
        { kind: "view", view: "reports", icon: <FaChartBar /> },
      ],
    },
    {
      title: "Inventory",
      items: [
        { kind: "view", view: "vehicles", icon: <FaCar />, badge: vehicleCount || undefined },
        { kind: "action", label: "Add vehicle", icon: <FaPlus />, onClick: onAddVehicle },
      ],
    },
    {
      title: "Content",
      items: [
        { kind: "view", view: "blog", icon: <FaNewspaper />, badge: postCount || undefined },
        { kind: "action", label: "New post", icon: <FaPlus />, onClick: onNewPost },
      ],
    },
    {
      title: "System",
      items: [
        { kind: "view", view: "activity", icon: <FaHistory /> },
        { kind: "view", view: "settings", icon: <FaCog /> },
      ],
    },
  ];

  return (
    <>
      <nav
        ref={navRef}
        className={`side${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-open" : ""}`}
        aria-label="Dashboard navigation"
        id="dash-nav"
      >
        <div className="side__brand">
          <a className="side__logo" href="/" title="Open the public website">
            <img src="/images/logo.png" alt="" width="28" height="28" />
          </a>
          <span className="side__name">
            Cherokee Auto
            <small>Staff Dashboard</small>
          </span>
          <button
            type="button"
            className="icon-btn icon-btn--plain side__close"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className="side__scroll">
          {groups.map((g, gi) => (
            <div className="side__group" key={gi}>
              {g.title && <p className="side__title">{g.title}</p>}
              <ul>
                {g.items.map((it) => {
                  const label = it.kind === "view" ? VIEW_LABEL[it.view] : it.label;
                  const active = it.kind === "view" && it.view === view;
                  return (
                    <li key={label}>
                      <button
                        type="button"
                        className={`side__link${active ? " is-active" : ""}${it.kind === "action" ? " side__link--action" : ""}`}
                        aria-current={active ? "page" : undefined}
                        data-tip={label}
                        aria-label={collapsed ? label : undefined}
                        onClick={() => {
                          if (it.kind === "view") go(it.view);
                          else it.onClick();
                          onCloseMobile();
                        }}
                      >
                        <span className="side__icon" aria-hidden="true">
                          {it.icon}
                        </span>
                        <span className="side__label">{label}</span>
                        {it.kind === "view" && it.badge ? (
                          <span
                            className={`side__badge${it.badgeWarn ? " side__badge--warn" : ""}`}
                            aria-label={`(${it.badge})`}
                          >
                            {it.badge}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="side__foot">
          <a
            className="side__link"
            href="/"
            target="_blank"
            rel="noopener"
            data-tip="View website"
            aria-label={collapsed ? "View website (opens a new tab)" : undefined}
          >
            <span className="side__icon" aria-hidden="true">
              <FaExternalLinkAlt />
            </span>
            <span className="side__label">View website</span>
          </a>
          <button
            type="button"
            className="side__link"
            onClick={onLogout}
            data-tip="Log out"
            aria-label={collapsed ? "Log out" : undefined}
          >
            <span className="side__icon" aria-hidden="true">
              <FaSignOutAlt />
            </span>
            <span className="side__label">Log out</span>
          </button>
          <button
            type="button"
            className="side__link side__collapse"
            onClick={onToggleCollapsed}
            data-tip={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            aria-controls="dash-nav"
          >
            <span className="side__icon" aria-hidden="true">
              {collapsed ? <FaChevronRight /> : <FaChevronLeft />}
            </span>
            <span className="side__label">Collapse</span>
          </button>
        </div>
      </nav>
      {mobileOpen && (
        <button
          type="button"
          className="side-backdrop"
          aria-label="Close navigation menu"
          onClick={onCloseMobile}
        />
      )}
    </>
  );
}

/* ---------------- Accessible Dropdown Menu ---------------- */

export function Menu({
  label,
  button,
  buttonClass,
  popClass,
  children,
  align = "end",
}: {
  label: string;
  button: React.ReactNode;
  buttonClass?: string;
  popClass?: string;
  children: (close: () => void) => React.ReactNode;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();

  const close = () => {
    setOpen(false);
    btn.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="menu" ref={wrap}>
      <button
        ref={btn}
        type="button"
        className={buttonClass}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        title={label}
        onClick={() => setOpen((o) => !o)}
      >
        {button}
      </button>
      {open && (
        <div
          className={`menu__pop menu__pop--${align}${popClass ? ` ${popClass}` : ""}`}
          role="menu"
          id={id}
          aria-label={label}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

/* ---------------- Top Bar ---------------- */

export function TopBar({
  view,
  go,
  email,
  theme,
  onToggleTheme,
  onOpenMenu,
  menuOpen,
  onSearch,
  onAddVehicle,
  onNewPost,
  onLogout,
  notifications,
  readNotifIds,
  onMarkAllRead,
  onMarkRead,
}: {
  view: View;
  go: (v: View) => void;
  email: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenMenu: () => void;
  menuOpen: boolean;
  onSearch: () => void;
  onAddVehicle: () => void;
  onNewPost: () => void;
  onLogout: () => void;
  notifications: NotificationItem[];
  readNotifIds: string[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
}) {
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {}
  };

  const unreadCount = notifications.filter((n) => !readNotifIds.includes(n.id)).length;

  return (
    <header className="topbar">
      <button
        type="button"
        className="icon-btn icon-btn--plain topbar__menu"
        onClick={onOpenMenu}
        aria-label="Open navigation menu"
        aria-expanded={menuOpen}
        aria-controls="dash-nav"
      >
        <FaBars aria-hidden="true" />
      </button>

      <nav className="crumbs" aria-label="Breadcrumb">
        <ol>
          <li>
            {view === "overview" ? (
              <span aria-current="page">Dashboard</span>
            ) : (
              <button type="button" className="link-btn" onClick={() => go("overview")}>
                Dashboard
              </button>
            )}
          </li>
          {view !== "overview" && (
            <li>
              <span aria-current="page">{VIEW_LABEL[view]}</span>
            </li>
          )}
        </ol>
      </nav>

      <button
        type="button"
        className="topbar__search"
        onClick={onSearch}
        aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
      >
        <FaSearch aria-hidden="true" />
        <span className="topbar__search-text">Search vehicles, posts, pages…</span>
        <kbd aria-hidden="true">{isMac ? "⌘K" : "Ctrl K"}</kbd>
      </button>

      <div className="topbar__tools">
        <button
          type="button"
          className="icon-btn icon-btn--plain topbar__search-icon"
          onClick={onSearch}
          aria-label="Search dashboard"
        >
          <FaSearch aria-hidden="true" />
        </button>

        <Menu
          label="Quick create"
          buttonClass="btn btn--primary btn--sm topbar__new"
          button={
            <>
              <FaPlus aria-hidden="true" /> <span className="topbar__new-text">New</span>
            </>
          }
        >
          {(close) => (
            <>
              <button type="button" role="menuitem" onClick={() => (close(), onAddVehicle())}>
                <FaCar aria-hidden="true" /> Add vehicle
              </button>
              <button type="button" role="menuitem" onClick={() => (close(), onNewPost())}>
                <FaNewspaper aria-hidden="true" /> New blog post
              </button>
            </>
          )}
        </Menu>

        <Menu
          label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ""}`}
          buttonClass="icon-btn icon-btn--plain"
          popClass="menu__pop--wide"
          button={
            <>
              <FaBell aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="notif-dot" aria-hidden="true">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </>
          }
        >
          {(close) => (
            <div>
              <div className="notif-pop__head">
                <strong>Notifications</strong>
                {unreadCount > 0 && (
                  <button type="button" className="link-btn" onClick={onMarkAllRead}>
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="notif-pop__empty">All caught up. No inventory or content alerts.</p>
              ) : (
                <ul className="notif-pop__list">
                  {notifications.slice(0, 12).map((n) => {
                    const unread = !readNotifIds.includes(n.id);
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          className={`notif-pop__item${unread ? " is-unread" : ""}`}
                          onClick={() => {
                            onMarkRead(n.id);
                            close();
                            n.onClick();
                          }}
                        >
                          <span
                            className={`notif-pop__dot${n.kind === "warn" ? " notif-pop__dot--warn" : ""}`}
                            aria-hidden="true"
                          />
                          <span className="notif-pop__body">
                            <strong>{n.title}</strong>
                            <small>{n.detail}</small>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </Menu>

        <button
          type="button"
          className="icon-btn icon-btn--plain"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Exit full screen" : "Enter full screen"}
          title={isFullscreen ? "Exit full screen" : "Full screen"}
        >
          {isFullscreen ? <FaCompress aria-hidden="true" /> : <FaExpand aria-hidden="true" />}
        </button>

        <button
          type="button"
          className="icon-btn icon-btn--plain"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
        >
          {theme === "dark" ? <FaSun aria-hidden="true" /> : <FaMoon aria-hidden="true" />}
        </button>

        <Menu
          label="Account menu"
          buttonClass="avatar-btn"
          button={<span className="avatar">{(email || "S")[0].toUpperCase()}</span>}
        >
          {(close) => (
            <>
              <div className="menu__head">
                <FaUserCircle aria-hidden="true" />
                <span>
                  Signed in as
                  <strong>{email || "Staff account"}</strong>
                </span>
              </div>
              <button type="button" role="menuitem" onClick={() => (close(), go("settings"))}>
                <FaCog aria-hidden="true" /> Settings & preferences
              </button>
              <button type="button" role="menuitem" onClick={() => (close(), go("activity"))}>
                <FaHistory aria-hidden="true" /> Activity log
              </button>
              <a role="menuitem" href="/" target="_blank" rel="noopener" onClick={() => setTimeout(close)}>
                <FaExternalLinkAlt aria-hidden="true" /> View public website
              </a>
              <hr />
              <button type="button" role="menuitem" onClick={() => (close(), onLogout())}>
                <FaSignOutAlt aria-hidden="true" /> Log out
              </button>
            </>
          )}
        </Menu>
      </div>
    </header>
  );
}

/* ---------------- Ctrl+K Command Palette ---------------- */

export type SearchItem = {
  id: string;
  group: "Recent" | "Actions" | "Pages" | "Vehicles" | "Blog posts";
  label: string;
  sub?: string;
  keywords?: string;
  run: () => void;
};

const RECENT_KEY = "cherokee-dash-recent";

export function CommandPalette({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: SearchItem[];
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (open && !d.open) {
      setQ("");
      setActive(0);
      d.showModal();
      window.setTimeout(() => input.current?.focus());
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  const recentIds: string[] = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    } catch {
      return [];
    }
  }, [open]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) {
      const recent = recentIds
        .map((id) => items.find((it) => it.id === id))
        .filter(Boolean)
        .map((it) => ({ ...it!, group: "Recent" as const }));
      return [...recent, ...items.filter((it) => it.group === "Actions" || it.group === "Pages")];
    }
    const words = term.split(/\s+/);
    return items
      .filter((it) => {
        const hay = `${it.label} ${it.sub ?? ""} ${it.keywords ?? ""}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .slice(0, 40);
  }, [q, items, recentIds]);

  useEffect(() => setActive(0), [q]);

  const choose = (it: SearchItem) => {
    if (it.group !== "Actions" && it.group !== "Pages") {
      try {
        const next = [it.id, ...recentIds.filter((x) => x !== it.id)].slice(0, 5);
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
    }
    onClose();
    it.run();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      choose(results[active]);
    }
  };

  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  let lastGroup = "";
  return (
    <dialog
      ref={dlg}
      className="palette"
      aria-label="Search the dashboard"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="palette__box">
        <label className="palette__input">
          <FaSearch aria-hidden="true" />
          <span className="sr-only">Search</span>
          <input
            ref={input}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            placeholder="Search by make, model, VIN, stock #, post title, or page…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd aria-hidden="true">Esc</kbd>
        </label>
        <ul className="palette__list" role="listbox" id={listId} aria-label="Search results">
          {results.length === 0 && <li className="palette__empty">Nothing matches “{q}”.</li>}
          {results.map((it, i) => {
            const head = it.group !== lastGroup ? it.group : "";
            lastGroup = it.group;
            return (
              <React.Fragment key={`${it.group}-${it.id}`}>
                {head && (
                  <li className="palette__group" role="presentation">
                    {head}
                  </li>
                )}
                <li
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={i === active ? "is-active" : undefined}
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(it)}
                >
                  <span>{it.label}</span>
                  {it.sub && <small>{it.sub}</small>}
                </li>
              </React.Fragment>
            );
          })}
        </ul>
        <p className="palette__foot" aria-hidden="true">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> move
          </span>
          <span>
            <kbd>Enter</kbd> open
          </span>
          <span>
            <kbd>Esc</kbd> close
          </span>
        </p>
      </div>
    </dialog>
  );
}

/* ---------------- Accessible Confirmation Modal ---------------- */

export interface ConfirmState {
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  state,
  onClose,
}: {
  state: ConfirmState | null;
  onClose: () => void;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (state && !d.open) d.showModal();
    else if (!state && d.open) d.close();
  }, [state]);

  const handleConfirm = async () => {
    if (!state) return;
    setBusy(true);
    try {
      await state.onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dlg}
      className="modal modal--sm"
      aria-labelledby="confirm-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      {state && (
        <div className="modal__inner">
          <div className="modal__head">
            <h2 id="confirm-title">{state.title}</h2>
            <button
              type="button"
              className="icon-btn icon-btn--plain"
              onClick={onClose}
              disabled={busy}
              aria-label="Close"
            >
              <FaTimes aria-hidden="true" />
            </button>
          </div>
          <p className="muted">{state.body}</p>
          <div className="form-actions">
            <button type="button" className="btn btn--light" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button
              type="button"
              className={`btn ${state.danger ? "btn--danger" : "btn--primary"}`}
              onClick={handleConfirm}
              disabled={busy}
            >
              {busy ? "Working…" : state.confirmLabel || "Confirm"}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
