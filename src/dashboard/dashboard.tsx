import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import {
  collection,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
} from "firebase/firestore";
import { ref, getDownloadURL, deleteObject } from "firebase/storage";
import { useUploadFile } from "react-firebase-hooks/storage";
import {
  FaArrowDown,
  FaArrowLeft,
  FaArrowRight,
  FaArrowUp,
  FaCar,
  FaCheck,
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaCloudUploadAlt,
  FaColumns,
  FaDollarSign,
  FaExclamationCircle,
  FaExternalLinkAlt,
  FaFileDownload,
  FaImage,
  FaNewspaper,
  FaPen,
  FaPlus,
  FaRegSquare,
  FaSearch,
  FaSort,
  FaSortDown,
  FaSortUp,
  FaStar,
  FaSyncAlt,
  FaTimes,
  FaTrashAlt,
} from "react-icons/fa";
import type { CarProps } from "./CarCard";
import { useFirebase } from "./firebase";
import { shrinkImage } from "./images";
import BlogManager, {
  emptyPost,
  fromSource,
  statusOf,
  type Row as PostRow,
  type SourcePost,
} from "./BlogManager";
import {
  CommandPalette,
  ConfirmDialog,
  Menu,
  Sidebar,
  TopBar,
  VIEW_LABEL,
  viewFromHash,
  type ConfirmState,
  type NotificationItem,
  type SearchItem,
  type View,
} from "./shell";
import { BarChart, DonutChart, Meter, RankList } from "./charts";
import { COLUMN_LABELS, usePrefs, type ColumnKey } from "./prefs";
import {
  dayKey,
  imagesOf,
  milesOf,
  money,
  parseDate,
  priceOf,
  titleOf,
  usd,
} from "./vehicleUtils";
import {
  appendAuditLog,
  clearAuditLog,
  formatAuditTime,
  readAuditLog,
  type AuditCategory,
  type AuditEntry,
} from "./auditLog";
import ReportsView from "./ReportsView";
import SettingsView from "./SettingsView";

type Field = {
  key: keyof CarProps;
  id: string;
  label: string;
  placeholder?: string;
  hint?: string;
  required?: boolean;
  mono?: boolean;
  wide?: boolean;
  inputMode?: "numeric" | "text" | "url";
};

const FIELDS: Field[] = [
  { key: "stockNumber", id: "StockNumber", label: "Stock #", placeholder: "e.g. 2410" },
  { key: "vin", id: "Vin", label: "VIN", required: true, mono: true, placeholder: "17 characters" },
  { key: "year", id: "Year", label: "Year", inputMode: "numeric", placeholder: "e.g. 2016" },
  { key: "make", id: "Make", label: "Make", placeholder: "e.g. Toyota" },
  { key: "model", id: "Model", label: "Model", placeholder: "e.g. Camry LE" },
  { key: "mileage", id: "Mileage", label: "Mileage", placeholder: "e.g. 118,400" },
  { key: "color", id: "Color", label: "Color", placeholder: "e.g. Silver" },
  { key: "cost", id: "Cost", label: "Price", placeholder: "e.g. 7990", hint: "Shown as the asking price on the website." },
  { key: "date", id: "Date", label: "Date", placeholder: "YYYY-MM-DD" },
  { key: "link", id: "Link", label: "External Link", inputMode: "url", placeholder: "https://", wide: true },
];

const EMPTY_VEHICLE: CarProps = {
  stockNumber: "",
  year: "",
  make: "",
  model: "",
  vin: "",
  mileage: "",
  color: "",
  cost: "",
  date: "",
  image: "",
  link: "",
  filePath: "",
  images: [],
  filePaths: [],
  primaryImageIndex: 0,
  slug: "",
  order: 0,
};

function computeHash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h) ^ s.charCodeAt(i);
  }
  return (h >>> 0).toString(36);
}

function computeSlug(v: Partial<CarProps>): string {
  return (
    (v.stockNumber && String(v.stockNumber).trim()) ||
    (v.slug && String(v.slug).trim()) ||
    computeHash(
      [
        v.year ?? "",
        v.make ?? "",
        v.model ?? "",
        v.vin ?? "",
        v.mileage ?? "",
        v.color ?? "",
        v.cost ?? "",
        v.date ?? "",
      ].join("|")
    )
  );
}

function normalizeVehicle(v: any, idx: number): CarProps {
  const images: string[] = Array.isArray(v.images)
    ? v.images
    : v.image
    ? [v.image]
    : [];
  const filePaths: string[] = Array.isArray(v.filePaths)
    ? v.filePaths
    : v.filePath
    ? [v.filePath]
    : [];
  const primaryImageIndex: number =
    typeof v.primaryImageIndex === "number" ? v.primaryImageIndex : 0;
  const slug = computeSlug(v);
  const order: number = typeof v.order === "number" ? v.order : idx;

  const image = images[primaryImageIndex] ?? images[0] ?? v.image ?? "";
  const filePath =
    filePaths[primaryImageIndex] ?? filePaths[0] ?? v.filePath ?? "";

  return {
    year: String(v.year ?? ""),
    make: String(v.make ?? ""),
    model: String(v.model ?? ""),
    mileage: String(v.mileage ?? ""),
    color: String(v.color ?? ""),
    image,
    link: String(v.link ?? ""),
    vin: String(v.vin ?? ""),
    stockNumber: v.stockNumber ? String(v.stockNumber) : undefined,
    cost: String(v.cost ?? ""),
    date: String(v.date ?? ""),
    filePath: filePath || undefined,
    images,
    filePaths,
    primaryImageIndex,
    slug,
    order,
  };
}

const csvCell = (v: unknown) => {
  const t = String(v ?? "");
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

type Toast = { id: number; text: string; kind: "ok" | "error" };
type SortKey = "order" | "title" | "stock" | "price" | "mileage" | "date";

const NOTIF_READ_KEY = "cherokee-dash-read-notifs";

const Dashboard = ({
  onLogout,
  userEmail = "",
}: {
  onLogout: () => void;
  userEmail?: string;
}) => {
  const { auth, db, storage } = useFirebase();
  const [uploadFile] = useUploadFile();
  const { prefs, update: updatePrefs, resolvedTheme } = usePrefs();
  const actor = userEmail || auth.currentUser?.email || "Staff";

  // Core Data
  const [vehicles, setVehicles] = useState<CarProps[]>([]);
  const [postRows, setPostRows] = useState<PostRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>(readAuditLog);

  // Navigation & Overlays
  const [view, setView] = useState<View>(() => viewFromHash(window.location.hash));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [blogDirty, setBlogDirty] = useState(false);
  const [blogCommand, setBlogCommand] = useState<
    { kind: "open"; slug: string; n: number } | { kind: "new"; n: number } | null
  >(null);

  // Vehicle CRUD State
  const [newVehicle, setNewVehicle] = useState<CarProps>(EMPTY_VEHICLE);
  const [editingVin, setEditingVin] = useState("");
  const [editedFields, setEditedFields] = useState<Partial<CarProps>>({});
  const addDialog = useRef<HTMLDialogElement>(null);

  // Inventory Table Filters / Sort / Bulk / Pagination
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "noPrice" | "noPhoto" | "noStock">("all");
  const [makeFilter, setMakeFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("order");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [selectedVins, setSelectedVins] = useState<string[]>([]);

  // Overview / Activity Controls
  const today = useMemo(() => new Date(), []);
  const [calMonth, setCalMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [chartMonths, setChartMonths] = useState<6 | 12>(6);
  const [auditFilter, setAuditFilter] = useState<"all" | AuditCategory>("all");
  const [auditQuery, setAuditQuery] = useState("");

  // Notification Read State
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(NOTIF_READ_KEY) || "[]");
    } catch {
      return [];
    }
  });

  const notify = useCallback((text: string, kind: Toast["kind"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    window.setTimeout(
      () => setToasts((t) => t.filter((x) => x.id !== id)),
      kind === "error" ? 7000 : 3500
    );
  }, []);

  const logEvent = useCallback(
    (category: AuditCategory, action: string, detail: string) => {
      setAuditEntries(appendAuditLog({ category, action, detail, actor }));
    },
    [actor]
  );

  // Data fetching
  const sortAndSet = (arr: CarProps[]) => {
    const sorted = [...arr].sort(
      (a, b) =>
        (a.order ?? Number.MAX_SAFE_INTEGER) -
        (b.order ?? Number.MAX_SAFE_INTEGER)
    );
    setVehicles(sorted);
  };

  const fetchVehiclesData = useCallback(async () => {
    try {
      setLoadError(false);
      const querySnapshot = await getDocs(collection(db, "vehicles"));
      const data: CarProps[] = [];
      querySnapshot.docs.forEach((d, idx) => {
        data.push(normalizeVehicle(d.data(), idx));
      });
      sortAndSet(data);
    } catch (error) {
      console.error("Fetch vehicles error:", error);
      setLoadError(true);
    } finally {
      setLoaded(true);
    }
  }, [db]);

  const fetchPostsSummary = useCallback(async () => {
    try {
      const [snap, srcRes] = await Promise.all([
        getDocs(collection(db, "posts")),
        fetch("/blog-source.json", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : []))
          .catch(() => []),
      ]);
      const dbPosts = snap.docs.map(
        (d: any) => ({ ...(emptyPost() as PostRow), ...d.data(), id: d.id }) as PostRow
      );
      const sources: SourcePost[] = Array.isArray(srcRes) ? srcRes : [];
      const merged = [
        ...dbPosts,
        ...sources
          .filter((src) => !dbPosts.some((p) => p.overridesFile && p.slug === src.slug))
          .map(fromSource),
      ];
      setPostRows(merged);
    } catch (error) {
      console.error("Fetch posts summary error:", error);
    }
  }, [db]);

  useEffect(() => {
    fetchVehiclesData();
    fetchPostsSummary();
  }, [fetchVehiclesData, fetchPostsSummary]);

  // Global keyboard shortcuts (Ctrl+K / Cmd+K)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Unsaved edits guard
  const isDirty = Object.keys(editedFields).length > 0;
  useEffect(() => {
    if (!isDirty && !busy) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty, busy]);

  const closeEditorNow = () => {
    setEditingVin("");
    setEditedFields({});
  };

  const okToDiscard = () =>
    !isDirty || window.confirm("You have unsaved vehicle changes. Discard them?");

  const closeEditor = () => {
    if (!okToDiscard()) return;
    closeEditorNow();
  };

  const go = useCallback(
    (next: View) => {
      if (next === view) return;
      if (
        (blogDirty || isDirty) &&
        !window.confirm("You have unsaved changes. Discard them?")
      ) {
        return;
      }
      setBlogDirty(false);
      closeEditorNow();
      setView(next);
      window.scrollTo({ top: 0 });
    },
    [view, blogDirty, isDirty]
  );

  // Logout
  const handleLogout = async () => {
    try {
      logEvent("auth", "Signed out", "Session ended by user");
      await signOut(auth);
      document.cookie = `isLoggedIn=; expires=${new Date(0).toUTCString()}; path=/; SameSite=Lax`;
      onLogout();
    } catch (error) {
      console.error("Logout error:", error);
      notify("Could not log out. Please try again.", "error");
    }
  };

  const withBusy = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (error) {
      console.error(error);
      notify("Something went wrong. Please check your connection and try again.", "error");
    } finally {
      setBusy("");
    }
  };

  // Vehicle CRUD
  const addVehicle = async (vehicle: CarProps): Promise<boolean> => {
    try {
      const slug = computeSlug(vehicle);
      const order =
        vehicles.length > 0
          ? Math.max(...vehicles.map((v) => (typeof v.order === "number" ? v.order : 0))) + 1
          : 0;

      const images = vehicle.images ?? (vehicle.image ? [vehicle.image] : []);
      const filePaths = vehicle.filePaths ?? (vehicle.filePath ? [vehicle.filePath] : []);
      const primaryImageIndex =
        typeof vehicle.primaryImageIndex === "number" ? vehicle.primaryImageIndex : 0;
      const primaryImage = images[primaryImageIndex] ?? images[0] ?? vehicle.image ?? "";
      const primaryPath = filePaths[primaryImageIndex] ?? filePaths[0] ?? vehicle.filePath ?? "";

      await setDoc(doc(db, "vehicles", String(vehicle.vin)), {
        ...vehicle,
        slug,
        order,
        images,
        filePaths,
        primaryImageIndex,
        image: primaryImage,
        filePath: primaryPath,
      });

      const newV = normalizeVehicle(
        { ...vehicle, slug, order, images, filePaths, primaryImageIndex },
        order
      );
      sortAndSet([...vehicles, newV]);
      const name = titleOf(vehicle);
      notify(`${name} added.`);
      logEvent("vehicle", "Added vehicle", `${name} (VIN ${vehicle.vin})`);
      return true;
    } catch (error) {
      console.error("Add vehicle error:", error);
      notify("Could not add the vehicle. Nothing was saved; please try again.", "error");
      return false;
    }
  };

  const editVehicle = async (vin: string, updatedVehicle: Partial<CarProps>) => {
    try {
      const rest = { ...updatedVehicle } as any;
      const current = vehicles.find((v) => v.vin === vin);
      const merged = { ...current, ...rest } as CarProps;

      const slug = computeSlug(merged);
      const images = merged.images ?? (merged.image ? [merged.image] : []);
      const filePaths = merged.filePaths ?? (merged.filePath ? [merged.filePath] : []);
      const primaryImageIndex =
        typeof merged.primaryImageIndex === "number" ? merged.primaryImageIndex : 0;
      const primaryImage = images[primaryImageIndex] ?? images[0] ?? merged.image ?? "";
      const primaryPath = filePaths[primaryImageIndex] ?? filePaths[0] ?? merged.filePath ?? "";

      const updatedVehicleData = {
        ...rest,
        slug,
        images,
        filePaths,
        primaryImageIndex,
        image: primaryImage,
        filePath: primaryPath,
      };

      await updateDoc(doc(db, "vehicles", vin), updatedVehicleData);
      notify("Changes saved.");
      logEvent("vehicle", "Updated vehicle", `${titleOf(merged)} (VIN ${vin})`);

      setVehicles((prev) =>
        prev
          .map((vehicle) =>
            vehicle.vin === vin
              ? normalizeVehicle({ ...vehicle, ...updatedVehicleData }, vehicle.order ?? 0)
              : vehicle
          )
          .sort(
            (a, b) =>
              (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER)
          )
      );
    } catch (error) {
      console.error("Edit vehicle error:", error);
      notify("Could not save changes. Please try again.", "error");
    }
  };

  const deleteVehicle = async (vehicle: CarProps, silent = false) => {
    try {
      await deleteDoc(doc(db, "vehicles", vehicle.vin));
      const paths = vehicle.filePaths ?? (vehicle.filePath ? [vehicle.filePath] : []);
      for (const p of paths) {
        if (!p) continue;
        try {
          await deleteObject(ref(storage, p));
        } catch {}
      }
      setVehicles((prev) => prev.filter((v) => v.vin !== vehicle.vin));
      setSelectedVins((prev) => prev.filter((id) => id !== vehicle.vin));
      if (editingVin === vehicle.vin) closeEditorNow();
      if (!silent) {
        notify("Vehicle deleted.");
        logEvent("vehicle", "Deleted vehicle", `${titleOf(vehicle)} (VIN ${vehicle.vin})`);
      }
    } catch (error) {
      console.error("Delete vehicle error:", error);
      if (!silent) notify("Could not delete the vehicle. Please try again.", "error");
    }
  };

  const handleNewImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const urls: string[] = [];
    const paths: string[] = [];

    for (const original of Array.from(files)) {
      const file = await shrinkImage(original);
      const filePath = `vehicleImages/${newVehicle.vin || "no-vin"}/${Date.now()}_${file.name}`;
      const imageRef = ref(storage, filePath);
      await uploadFile(imageRef, file, { contentType: file.type || "image/jpeg" });
      urls.push(await getDownloadURL(imageRef));
      paths.push(filePath);
    }

    setNewVehicle((prev) => ({
      ...prev,
      images: urls,
      filePaths: paths,
      primaryImageIndex: 0,
      image: urls[0] ?? "",
      filePath: paths[0] ?? "",
    }));
  };

  const handleEditAddImages = async (
    vehicle: CarProps,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const images = [...(editedFields.images ?? imagesOf(vehicle))];
    const filePaths = [
      ...(editedFields.filePaths ?? vehicle.filePaths ?? (vehicle.filePath ? [vehicle.filePath] : [])),
    ];

    for (const original of Array.from(files)) {
      const file = await shrinkImage(original);
      const filePath = `vehicleImages/${vehicle.vin}/${Date.now()}_${file.name}`;
      const imageRef = ref(storage, filePath);
      await uploadFile(imageRef, file, { contentType: file.type || "image/jpeg" });
      images.push(await getDownloadURL(imageRef));
      filePaths.push(filePath);
    }

    await editVehicle(vehicle.vin, { images, filePaths });
    e.target.value = "";
  };

  const handleDeleteImageAt = async (vehicle: CarProps, index: number) => {
    const images = [...(editedFields.images ?? imagesOf(vehicle))];
    const filePaths = [
      ...(editedFields.filePaths ?? vehicle.filePaths ?? (vehicle.filePath ? [vehicle.filePath] : [])),
    ];
    const pathToDelete = filePaths[index];
    if (pathToDelete) {
      try {
        await deleteObject(ref(storage, pathToDelete));
      } catch {}
    }
    images.splice(index, 1);
    filePaths.splice(index, 1);

    let primary = editedFields.primaryImageIndex ?? vehicle.primaryImageIndex ?? 0;
    if (primary === index) primary = 0;
    else if (primary > index) primary = primary - 1;

    await editVehicle(vehicle.vin, { images, filePaths, primaryImageIndex: primary });
  };

  const handleReorderImage = async (
    vehicle: CarProps,
    index: number,
    direction: "up" | "down"
  ) => {
    const images = [...imagesOf(vehicle)];
    const filePaths = [...(vehicle.filePaths ?? (vehicle.filePath ? [vehicle.filePath] : []))];
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= images.length) return;

    [images[index], images[target]] = [images[target], images[index]];
    [filePaths[index], filePaths[target]] = [filePaths[target], filePaths[index]];

    let primary = vehicle.primaryImageIndex ?? 0;
    if (primary === index) primary = target;
    else if (primary === target) primary = index;

    await editVehicle(vehicle.vin, { images, filePaths, primaryImageIndex: primary });
  };

  const moveVehicle = async (idx: number, dir: "up" | "down") => {
    const arr = [...vehicles];
    const targetIdx = dir === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= arr.length) return;
    const a = arr[idx];
    const b = arr[targetIdx];
    const aOrder = typeof a.order === "number" ? a.order : idx;
    const bOrder = typeof b.order === "number" ? b.order : targetIdx;

    await updateDoc(doc(db, "vehicles", a.vin), { order: bOrder });
    await updateDoc(doc(db, "vehicles", b.vin), { order: aOrder });

    const newArr = [...arr];
    newArr[idx] = { ...b, order: aOrder };
    newArr[targetIdx] = { ...a, order: bOrder };
    sortAndSet(newArr);
    logEvent("vehicle", "Reordered inventory", `Moved ${titleOf(a)} ${dir}`);
  };

  const startEdit = (vin: string) => {
    if (editingVin && editingVin !== vin && !okToDiscard()) return false;
    setEditingVin(vin);
    setEditedFields({});
    return true;
  };

  const openEditor = (vin: string) => {
    setView("vehicles");
    setQuery("");
    setFilter("all");
    setMakeFilter("all");
    setSortKey("order");
    setSortDir("asc");
    if (!startEdit(vin)) return;
    window.setTimeout(() => {
      document.getElementById(`row-${vin}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 80);
  };

  const openAddVehicle = () => {
    setNewVehicle({ ...EMPTY_VEHICLE, date: new Date().toISOString().slice(0, 10) });
    addDialog.current?.showModal();
  };

  const openNewPost = () => {
    setView("blog");
    setBlogCommand({ kind: "new", n: Date.now() });
  };

  const openPostBySlug = (slug: string) => {
    setView("blog");
    setBlogCommand({ kind: "open", slug, n: Date.now() });
  };

  const submitNewVehicle = () => {
    const vin = String(newVehicle.vin ?? "").trim();
    const clash = vehicles.find((v) => v.vin.trim().toUpperCase() === vin.toUpperCase());
    if (clash) {
      notify(
        `VIN ${vin} is already listed (${titleOf(clash)}). Edit that vehicle instead; nothing was saved.`,
        "error"
      );
      return;
    }
    withBusy("new", async () => {
      if (await addVehicle({ ...newVehicle, vin })) {
        setNewVehicle(EMPTY_VEHICLE);
        addDialog.current?.close();
      }
    });
  };

  const confirmDeleteVehicle = (vehicle: CarProps) => {
    setConfirmState({
      title: `Delete ${titleOf(vehicle)}?`,
      body: `VIN ${vehicle.vin} will be permanently removed from the website and all associated photos deleted from storage. This cannot be undone.`,
      confirmLabel: "Delete vehicle",
      danger: true,
      onConfirm: () => withBusy(vehicle.vin, () => deleteVehicle(vehicle)),
    });
  };

  const confirmBulkDelete = () => {
    const targets = vehicles.filter((v) => selectedVins.includes(v.vin));
    if (!targets.length) return;
    setConfirmState({
      title: `Delete ${targets.length} selected vehicle(s)?`,
      body: `All ${targets.length} selected vehicles and their photos will be permanently removed from the website. This cannot be undone.`,
      confirmLabel: `Delete ${targets.length} vehicle(s)`,
      danger: true,
      onConfirm: async () => {
        for (const v of targets) {
          await deleteVehicle(v, true);
        }
        setSelectedVins([]);
        notify(`Deleted ${targets.length} vehicle(s).`);
        logEvent("vehicle", "Bulk deleted vehicles", `Removed ${targets.length} listings`);
      },
    });
  };

  const confirmDeleteImage = (vehicle: CarProps, i: number) => {
    setConfirmState({
      title: `Delete photo ${i + 1}?`,
      body: `Remove photo ${i + 1} from ${titleOf(vehicle)}? This cannot be undone.`,
      confirmLabel: "Delete photo",
      danger: true,
      onConfirm: () => withBusy(vehicle.vin, () => handleDeleteImageAt(vehicle, i)),
    });
  };

  // Exports
  const siteUrl = (v: CarProps) => `/vehicle#${encodeURIComponent(v.slug ?? "")}`;

  const exportCsv = (subset?: CarProps[]) => {
    const list = subset && subset.length ? subset : vehicles;
    const head = [
      "Order",
      "Stock #",
      "Year",
      "Make",
      "Model",
      "VIN",
      "Mileage",
      "Color",
      "Price",
      "Date",
      "Photos",
      "Website link",
    ];
    const rows = list.map((v, i) =>
      [
        i + 1,
        v.stockNumber,
        v.year,
        v.make,
        v.model,
        v.vin,
        v.mileage,
        v.color,
        v.cost,
        v.date,
        imagesOf(v).length,
        `${window.location.origin}${siteUrl(v)}`,
      ]
        .map(csvCell)
        .join(",")
    );
    const blob = new Blob(["\uFEFF" + [head.join(","), ...rows].join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cherokee-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    logEvent("system", "Exported inventory CSV", `Downloaded ${list.length} vehicle rows`);
  };

  const exportBackupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      environment: __DASH_PREVIEW__ ? "preview" : "production",
      vehicleCount: vehicles.length,
      postCount: postRows.length,
      vehicles,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cherokee-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    notify("Backup JSON downloaded.");
    logEvent("system", "Downloaded JSON backup", `${vehicles.length} vehicles`);
  };

  const exportAuditCsv = () => {
    const head = ["Timestamp", "Category", "Action", "Detail", "Actor"];
    const rows = auditEntries.map((e) =>
      [e.ts, e.category, e.action, e.detail, e.actor].map(csvCell).join(",")
    );
    const blob = new Blob(["\uFEFF" + [head.join(","), ...rows].join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cherokee-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  // Real Computed Metrics
  const missingPhotos = useMemo(
    () => vehicles.filter((v) => imagesOf(v).length === 0),
    [vehicles]
  );
  const noPriceCount = useMemo(
    () => vehicles.filter((v) => !priceOf(v.cost)).length,
    [vehicles]
  );
  const noStockCount = useMemo(
    () => vehicles.filter((v) => !v.stockNumber?.trim()).length,
    [vehicles]
  );
  const totalPhotos = useMemo(
    () => vehicles.reduce((n, v) => n + imagesOf(v).length, 0),
    [vehicles]
  );
  const totalValue = useMemo(
    () => vehicles.reduce((sum, v) => sum + priceOf(v.cost), 0),
    [vehicles]
  );
  const pricedCount = vehicles.length - noPriceCount;
  const avgPrice = pricedCount ? Math.round(totalValue / pricedCount) : 0;

  const addedThisWeek = useMemo(() => {
    const weekAgo = new Date(today.getTime() - 7 * 864e5);
    return vehicles.filter((v) => {
      const d = parseDate(v.date);
      return d && d >= weekAgo && d <= today;
    }).length;
  }, [vehicles, today]);

  const postCounts = useMemo(() => {
    let published = 0;
    let drafts = 0;
    let scheduled = 0;
    postRows.forEach((p) => {
      const st = statusOf(p);
      if (st === "published" || st === "original" || st === "edited") published++;
      else if (st === "scheduled") scheduled++;
      else drafts++;
    });
    return { total: postRows.length, published, drafts, scheduled };
  }, [postRows]);

  // Actionable To-Do List (real missing fields only)
  const todos = useMemo(
    () =>
      vehicles.flatMap((v) => {
        const t = titleOf(v);
        const items: { key: string; vin: string; text: string }[] = [];
        if (imagesOf(v).length === 0)
          items.push({ key: `${v.vin}-p`, vin: v.vin, text: `Add a photo for ${t}` });
        if (!priceOf(v.cost))
          items.push({ key: `${v.vin}-c`, vin: v.vin, text: `Set asking price for ${t}` });
        return items;
      }),
    [vehicles]
  );

  // Real Notifications derived strictly from live records
  const notifications = useMemo<NotificationItem[]>(() => {
    const list: NotificationItem[] = [];
    missingPhotos.forEach((v) =>
      list.push({
        id: `n-photo-${v.vin}`,
        title: `Missing photo: ${titleOf(v)}`,
        detail: `VIN ${v.vin} is showing a placeholder image on the website.`,
        kind: "warn",
        onClick: () => openEditor(v.vin),
      })
    );
    vehicles
      .filter((v) => !priceOf(v.cost))
      .forEach((v) =>
        list.push({
          id: `n-price-${v.vin}`,
          title: `No price set: ${titleOf(v)}`,
          detail: `Displays "Call for price" until a price is added.`,
          kind: "warn",
          onClick: () => openEditor(v.vin),
        })
      );
    postRows
      .filter((p) => statusOf(p) === "draft" || statusOf(p) === "editing")
      .forEach((p) =>
        list.push({
          id: `n-post-${p.id}`,
          title: `Unpublished draft: ${p.title || "Untitled"}`,
          detail: "Saved in dashboard, not yet live on the website.",
          kind: "info",
          onClick: () => openPostBySlug(p.slug),
        })
      );
    return list;
  }, [missingPhotos, vehicles, postRows]);

  const markRead = (id: string) => {
    setReadNotifIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id].slice(-100);
      try {
        localStorage.setItem(NOTIF_READ_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const markAllRead = () => {
    const all = Array.from(new Set([...readNotifIds, ...notifications.map((n) => n.id)]));
    setReadNotifIds(all);
    try {
      localStorage.setItem(NOTIF_READ_KEY, JSON.stringify(all));
    } catch {}
  };

  // Charts Data (100% real records)
  const monthlyAdditions = useMemo(() => {
    const buckets: { key: string; label: string; value: number }[] = [];
    for (let i = chartMonths - 1; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const label = d.toLocaleDateString("en-US", { month: "short" });
      buckets.push({ key, label, value: 0 });
    }
    const map = new Map(buckets.map((b) => [b.key, b]));
    vehicles.forEach((v) => {
      const d = parseDate(v.date);
      if (!d) return;
      const hit = map.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (hit) hit.value++;
    });
    return buckets.map((b) => ({ label: b.label, value: b.value }));
  }, [vehicles, chartMonths, today]);

  const makeCounts = useMemo(() => {
    const map = new Map<string, number>();
    vehicles.forEach((v) => {
      const m = (v.make || "Other").trim() || "Other";
      map.set(m, (map.get(m) ?? 0) + 1);
    });
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value]) => ({ label, value }));
  }, [vehicles]);

  const priceBrackets = useMemo(() => {
    const bins = [
      { label: "Under $6k", value: 0 },
      { label: "$6k – $9k", value: 0 },
      { label: "$9k – $12k", value: 0 },
      { label: "$12k+", value: 0 },
      { label: "Unpriced", value: 0 },
    ];
    vehicles.forEach((v) => {
      const p = priceOf(v.cost);
      if (!p) bins[4].value++;
      else if (p < 6000) bins[0].value++;
      else if (p < 9000) bins[1].value++;
      else if (p < 12000) bins[2].value++;
      else bins[3].value++;
    });
    return bins;
  }, [vehicles]);

  // Calendar Data
  const datedDays = useMemo(() => {
    const map = new Map<string, string[]>();
    vehicles.forEach((v) => {
      const d = parseDate(v.date);
      if (!d) return;
      const k = dayKey(d);
      map.set(k, [...(map.get(k) ?? []), titleOf(v)]);
    });
    return map;
  }, [vehicles]);

  const firstOfMonth = calMonth;
  const calStart = new Date(
    firstOfMonth.getFullYear(),
    firstOfMonth.getMonth(),
    1 - firstOfMonth.getDay()
  );
  const calCells = Array.from(
    { length: 42 },
    (_, i) => new Date(calStart.getFullYear(), calStart.getMonth(), calStart.getDate() + i)
  );
  const calWeeks =
    calCells[35].getMonth() !== firstOfMonth.getMonth() ? calCells.slice(0, 35) : calCells;
  const shiftMonth = (n: number) =>
    setCalMonth(new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth() + n, 1));

  // Inventory Table Filtering, Sorting, Pagination
  const uniqueMakes = useMemo(
    () =>
      Array.from(new Set(vehicles.map((v) => (v.make || "").trim()).filter(Boolean))).sort(),
    [vehicles]
  );

  const q = query.trim().toLowerCase();
  const filtering = !!q || filter !== "all" || makeFilter !== "all" || sortKey !== "order" || sortDir !== "asc";

  const filteredVehicles = useMemo(() => {
    const list = vehicles.filter((v) => {
      if (filter === "noPrice" && priceOf(v.cost) > 0) return false;
      if (filter === "noPhoto" && imagesOf(v).length > 0) return false;
      if (filter === "noStock" && v.stockNumber?.trim()) return false;
      if (makeFilter !== "all" && (v.make || "").trim() !== makeFilter) return false;
      if (!q) return true;
      return [v.stockNumber, v.year, v.make, v.model, v.vin, v.color]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case "title":
          return titleOf(a).localeCompare(titleOf(b)) * dir;
        case "stock":
          return (a.stockNumber || "").localeCompare(b.stockNumber || "") * dir;
        case "price":
          return (priceOf(a.cost) - priceOf(b.cost)) * dir;
        case "mileage":
          return ((milesOf(a.mileage) ?? -1) - (milesOf(b.mileage) ?? -1)) * dir;
        case "date":
          return ((parseDate(a.date)?.getTime() ?? 0) - (parseDate(b.date)?.getTime() ?? 0)) * dir;
        default:
          return ((a.order ?? 0) - (b.order ?? 0)) * dir;
      }
    });
  }, [vehicles, filter, makeFilter, q, sortKey, sortDir]);

  useEffect(() => setPage(1), [query, filter, makeFilter, sortKey, sortDir, prefs.pageSize]);

  const pageSize = prefs.pageSize;
  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(filteredVehicles.length / pageSize)) : 1;
  const safePage = Math.min(page, totalPages);
  const pagedVehicles =
    pageSize > 0
      ? filteredVehicles.slice((safePage - 1) * pageSize, safePage * pageSize)
      : filteredVehicles;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "price" || key === "date" ? "desc" : "asc");
    }
  };

  const SortIcon = ({ k }: { k: SortKey }) =>
    sortKey !== k ? (
      <FaSort aria-hidden="true" style={{ opacity: 0.45 }} />
    ) : sortDir === "asc" ? (
      <FaSortUp aria-hidden="true" />
    ) : (
      <FaSortDown aria-hidden="true" />
    );

  const allOnPageSelected =
    pagedVehicles.length > 0 && pagedVehicles.every((v) => selectedVins.includes(v.vin));

  const toggleSelectAllPage = () => {
    if (allOnPageSelected) {
      setSelectedVins((prev) => prev.filter((id) => !pagedVehicles.some((v) => v.vin === id)));
    } else {
      setSelectedVins((prev) =>
        Array.from(new Set([...prev, ...pagedVehicles.map((v) => v.vin)]))
      );
    }
  };

  const toggleSelectVin = (vin: string) => {
    setSelectedVins((prev) =>
      prev.includes(vin) ? prev.filter((x) => x !== vin) : [...prev, vin]
    );
  };

  // Command Palette Items
  const searchItems = useMemo<SearchItem[]>(() => {
    const pages: SearchItem[] = (Object.keys(VIEW_LABEL) as View[]).map((v) => ({
      id: `page-${v}`,
      group: "Pages",
      label: VIEW_LABEL[v],
      sub: "Navigate",
      run: () => go(v),
    }));
    const actions: SearchItem[] = [
      { id: "act-add-v", group: "Actions", label: "Add new vehicle", sub: "Inventory", run: openAddVehicle },
      { id: "act-add-p", group: "Actions", label: "Write new blog post", sub: "Blog CMS", run: openNewPost },
      { id: "act-csv", group: "Actions", label: "Export inventory CSV", sub: "Download", run: () => exportCsv() },
      {
        id: "act-theme",
        group: "Actions",
        label: `Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`,
        sub: "Appearance",
        run: () => updatePrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" }),
      },
    ];
    const vItems: SearchItem[] = vehicles.map((v) => ({
      id: `v-${v.vin}`,
      group: "Vehicles",
      label: titleOf(v),
      sub: [v.stockNumber && `#${v.stockNumber}`, money(v.cost) || "No price"].filter(Boolean).join(" · "),
      keywords: `${v.vin} ${v.color} ${v.stockNumber ?? ""}`,
      run: () => openEditor(v.vin),
    }));
    const pItems: SearchItem[] = postRows.map((p) => ({
      id: `p-${p.id}`,
      group: "Blog posts",
      label: p.title || "Untitled post",
      sub: `/blog/${p.slug}`,
      keywords: p.description,
      run: () => openPostBySlug(p.slug),
    }));
    return [...actions, ...pages, ...vItems, ...pItems];
  }, [vehicles, postRows, resolvedTheme, go, updatePrefs]);

  // Filtered Audit Log
  const filteredAudit = useMemo(() => {
    const aq = auditQuery.trim().toLowerCase();
    return auditEntries.filter((e) => {
      if (auditFilter !== "all" && e.category !== auditFilter) return false;
      if (!aq) return true;
      return `${e.action} ${e.detail} ${e.actor}`.toLowerCase().includes(aq);
    });
  }, [auditEntries, auditFilter, auditQuery]);

  // Visible columns count for colSpan
  const visibleColCount =
    4 + // checkbox + order + vehicle + actions
    (Object.keys(COLUMN_LABELS) as ColumnKey[]).filter((k) => prefs.columns[k]).length;

  const editValue = (vehicle: CarProps, key: keyof CarProps) =>
    editedFields[key] !== undefined ? String(editedFields[key] ?? "") : String(vehicle[key] ?? "");

  const newImages = newVehicle.images ?? [];

  return (
    <div className={`shell${prefs.collapsed ? " is-collapsed" : ""}`}>
      <Sidebar
        view={view}
        go={go}
        collapsed={prefs.collapsed}
        onToggleCollapsed={() => updatePrefs({ collapsed: !prefs.collapsed })}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onAddVehicle={openAddVehicle}
        onNewPost={openNewPost}
        onLogout={handleLogout}
        vehicleCount={vehicles.length}
        postCount={postRows.length}
        todoCount={todos.length}
      />

      <div className="shell__main">
        {__DASH_PREVIEW__ && (
          <div className="dash-preview" role="note">
            Preview mode: sample cars and posts only. Nothing touches real Firebase data; changes reset on reload.
          </div>
        )}

        <TopBar
          view={view}
          go={go}
          email={actor}
          theme={resolvedTheme}
          onToggleTheme={() =>
            updatePrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" })
          }
          onOpenMenu={() => setMobileMenuOpen(true)}
          menuOpen={mobileMenuOpen}
          onSearch={() => setPaletteOpen(true)}
          onAddVehicle={openAddVehicle}
          onNewPost={openNewPost}
          onLogout={handleLogout}
          notifications={notifications}
          readNotifIds={readNotifIds}
          onMarkAllRead={markAllRead}
          onMarkRead={markRead}
        />

        <main>
          {/* ================= OVERVIEW VIEW ================= */}
          {view === "overview" && (
            <div className="page">
              <div className="page__head">
                <div>
                  <h1>Overview</h1>
                  <p className="page__sub">
                    Real-time inventory performance, listing health, and dealership content activity.
                  </p>
                </div>
                <div className="page__actions">
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={() => {
                      fetchVehiclesData();
                      fetchPostsSummary();
                      notify("Dashboard data refreshed.");
                    }}
                  >
                    <FaSyncAlt aria-hidden="true" /> Refresh
                  </button>
                  <button type="button" className="btn btn--primary btn--sm" onClick={openAddVehicle}>
                    <FaPlus aria-hidden="true" /> Add vehicle
                  </button>
                </div>
              </div>

              {loadError && (
                <div className="alert" role="alert">
                  Could not load vehicles from Firestore. Check your connection.
                  <button type="button" className="btn btn--outline btn--sm" onClick={fetchVehiclesData}>
                    Try again
                  </button>
                </div>
              )}

              <section className="kpi-grid" aria-label="Key dealership metrics">
                <article className="kpi">
                  <div className="kpi__top">
                    <h2>Active Vehicles</h2>
                    <span className="kpi__icon" aria-hidden="true"><FaCar /></span>
                  </div>
                  <strong className="kpi__num">{vehicles.length}</strong>
                  <p className="kpi__sub">
                    <span>{addedThisWeek > 0 ? `+${addedThisWeek} added in last 7d` : "Live on website"}</span>
                    <button type="button" className="link-btn" onClick={() => go("vehicles")}>
                      Manage →
                    </button>
                  </p>
                </article>

                <article className="kpi">
                  <div className="kpi__top">
                    <h2>Inventory Value</h2>
                    <span className="kpi__icon" aria-hidden="true"><FaDollarSign /></span>
                  </div>
                  <strong className="kpi__num">{usd(totalValue)}</strong>
                  <p className="kpi__sub">
                    <span>Avg: {avgPrice ? usd(avgPrice) : "—"}</span>
                    <span>{pricedCount} priced</span>
                  </p>
                </article>

                <article className={`kpi${todos.length ? " kpi--warn" : ""}`}>
                  <div className="kpi__top">
                    <h2>Needs Attention</h2>
                    <span className="kpi__icon" aria-hidden="true"><FaExclamationCircle /></span>
                  </div>
                  <strong className="kpi__num">{todos.length}</strong>
                  <p className="kpi__sub">
                    <span>
                      {missingPhotos.length} no photo · {noPriceCount} no price
                    </span>
                  </p>
                </article>

                <article className="kpi">
                  <div className="kpi__top">
                    <h2>Blog Articles</h2>
                    <span className="kpi__icon" aria-hidden="true"><FaNewspaper /></span>
                  </div>
                  <strong className="kpi__num">{postCounts.total}</strong>
                  <p className="kpi__sub">
                    <span>{postCounts.published} live · {postCounts.drafts} drafts</span>
                    <button type="button" className="link-btn" onClick={() => go("blog")}>
                      Open →
                    </button>
                  </p>
                </article>
              </section>

              <div className="grid-2">
                <BarChart
                  title="Vehicles added by month"
                  sub="Based on recorded vehicle listing dates"
                  data={monthlyAdditions}
                  unit="vehicles"
                  actions={
                    <div className="seg" role="group" aria-label="Timeframe">
                      {([6, 12] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          className="seg-btn"
                          aria-pressed={chartMonths === m}
                          onClick={() => setChartMonths(m)}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  }
                />
                <DonutChart
                  title="Price distribution"
                  sub="Active listings grouped by asking price"
                  data={priceBrackets}
                  unit="vehicles"
                  centerLabel="vehicles"
                />
              </div>

              <div className="grid-main-side">
                <div style={{ display: "grid", gap: "1.15rem" }}>
                  <RankList
                    title="Top makes on the lot"
                    sub={`${totalPhotos} total photos (${vehicles.length ? (totalPhotos / vehicles.length).toFixed(1) : 0} avg/vehicle)`}
                    data={makeCounts}
                    unit="vehicles"
                  />

                  <section className="panel">
                    <div className="panel__head">
                      <div>
                        <h2>Listing completeness</h2>
                        <p className="chart-card__sub">Real-time data quality across active vehicles</p>
                      </div>
                      <button type="button" className="link-btn" onClick={() => go("reports")}>
                        Full report →
                      </button>
                    </div>
                    <div className="meters">
                      <Meter
                        label="Vehicles with photos"
                        value={vehicles.length - missingPhotos.length}
                        total={vehicles.length}
                      />
                      <Meter
                        label="Vehicles with asking price"
                        value={pricedCount}
                        total={vehicles.length}
                      />
                      <Meter
                        label="Vehicles with stock number"
                        value={vehicles.length - noStockCount}
                        total={vehicles.length}
                      />
                    </div>
                  </section>

                  <section className="panel">
                    <div className="panel__head">
                      <div>
                        <h2>Recent activity</h2>
                        <p className="chart-card__sub">Latest actions recorded in this browser</p>
                      </div>
                      <button type="button" className="link-btn" onClick={() => go("activity")}>
                        View all →
                      </button>
                    </div>
                    {auditEntries.length === 0 ? (
                      <p className="muted small">
                        No actions recorded yet. Vehicle edits, uploads, and blog changes will appear here.
                      </p>
                    ) : (
                      <ul className="timeline">
                        {auditEntries.slice(0, 5).map((e) => (
                          <li key={e.id} className="timeline__item">
                            <span className={`timeline__badge timeline__badge--${e.category}`}>
                              {e.category}
                            </span>
                            <div className="timeline__body">
                              <strong>{e.action}</strong>
                              <small>{e.detail}</small>
                            </div>
                            <span className="timeline__time">{formatAuditTime(e.ts)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>

                <aside style={{ display: "grid", gap: "1.15rem" }}>
                  <section className="side-card" id="todo" aria-labelledby="todo-title">
                    <div className="side-card__top">
                      <h2 id="todo-title">Action items</h2>
                      <button type="button" className="link-btn" onClick={openAddVehicle}>
                        + Add vehicle
                      </button>
                    </div>
                    {todos.length === 0 ? (
                      <p className="todo-done">
                        <FaCheckCircle aria-hidden="true" /> Every vehicle has a photo and a price.
                      </p>
                    ) : (
                      <ul className="todo">
                        {todos.slice(0, 10).map((t) => (
                          <li key={t.key}>
                            <button type="button" onClick={() => openEditor(t.vin)}>
                              <FaRegSquare aria-hidden="true" />
                              <span>{t.text}</span>
                            </button>
                          </li>
                        ))}
                        {todos.length > 10 && (
                          <li className="side-note">+{todos.length - 10} more items in Inventory</li>
                        )}
                      </ul>
                    )}
                  </section>

                  <section className="side-card" aria-labelledby="cal-title">
                    <h2 id="cal-title" style={{ marginBottom: "0.75rem" }}>Inventory calendar</h2>
                    <div className="cal__bar">
                      <span className="cal__month">
                        {firstOfMonth
                          .toLocaleDateString("en-US", { month: "long", year: "numeric" })
                          .toUpperCase()}
                      </span>
                      <span>
                        <button
                          type="button"
                          className="icon-btn icon-btn--plain"
                          onClick={() => shiftMonth(-1)}
                          aria-label="Previous month"
                        >
                          <FaChevronLeft aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--plain"
                          onClick={() => shiftMonth(1)}
                          aria-label="Next month"
                        >
                          <FaChevronRight aria-hidden="true" />
                        </button>
                      </span>
                    </div>
                    <div className="cal" role="grid" aria-label="Vehicles by listing date">
                      {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                        <span key={d} className="cal__dow" role="columnheader">
                          {d}
                        </span>
                      ))}
                      {calWeeks.map((d) => {
                        const cars = datedDays.get(dayKey(d));
                        const isToday = dayKey(d) === dayKey(today);
                        const out = d.getMonth() !== firstOfMonth.getMonth();
                        return (
                          <span
                            key={d.toISOString()}
                            role="gridcell"
                            className={`cal__day${out ? " is-out" : ""}${isToday ? " is-today" : ""}${cars ? " has-cars" : ""}`}
                            title={cars ? `${cars.length} vehicle(s): ${cars.join(", ")}` : undefined}
                            aria-label={`${d.toDateString()}${cars ? `, ${cars.length} vehicle(s)` : ""}`}
                          >
                            {d.getDate()}
                          </span>
                        );
                      })}
                    </div>
                    <p className="side-note">Dots mark days with recorded vehicle dates.</p>
                  </section>
                </aside>
              </div>
            </div>
          )}

          {/* ================= VEHICLES VIEW ================= */}
          {view === "vehicles" && (
            <div className="page">
              <div className="page__head">
                <div>
                  <h1>
                    Vehicles <span className="count">{vehicles.length}</span>
                  </h1>
                  <p className="page__sub">
                    Manage lot inventory, display order, pricing, and multi-photo galleries.
                  </p>
                </div>
                <div className="page__actions">
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={() => exportCsv()}
                    disabled={!vehicles.length}
                  >
                    <FaFileDownload aria-hidden="true" /> Export CSV
                  </button>
                  <button type="button" className="btn btn--primary btn--sm" onClick={openAddVehicle}>
                    <FaPlus aria-hidden="true" /> Add vehicle
                  </button>
                </div>
              </div>

              {loadError && (
                <div className="alert" role="alert">
                  Could not load the vehicles. Check your connection.
                  <button type="button" className="btn btn--outline btn--sm" onClick={fetchVehiclesData}>
                    Try again
                  </button>
                </div>
              )}

              <div className="toolbar">
                <div className="toolbar__left">
                  <label className="search">
                    <FaSearch aria-hidden="true" />
                    <span className="sr-only">Search vehicles</span>
                    <input
                      type="search"
                      placeholder="Search stock #, VIN, make, model, color…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <select
                    className="select-sm"
                    aria-label="Filter by make"
                    value={makeFilter}
                    onChange={(e) => setMakeFilter(e.target.value)}
                  >
                    <option value="all">All makes</option>
                    {uniqueMakes.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="toolbar__right">
                  <div className="chips" role="group" aria-label="Filter vehicles by status">
                    {([
                      ["all", "All", vehicles.length],
                      ["noPrice", "No price", noPriceCount],
                      ["noPhoto", "No photo", missingPhotos.length],
                      ["noStock", "No stock #", noStockCount],
                    ] as const).map(([key, label, n]) => (
                      <button
                        key={key}
                        type="button"
                        className={`chip${filter === key ? " is-on" : ""}`}
                        aria-pressed={filter === key}
                        onClick={() => setFilter(key)}
                      >
                        {label} <span>{n}</span>
                      </button>
                    ))}
                  </div>

                  <Menu
                    label="Visible columns"
                    buttonClass="btn btn--outline btn--sm"
                    button={
                      <>
                        <FaColumns aria-hidden="true" /> Columns
                      </>
                    }
                  >
                    {() => (
                      <>
                        {(Object.keys(COLUMN_LABELS) as ColumnKey[]).map((k) => (
                          <label key={k} role="menuitemcheckbox" aria-checked={prefs.columns[k]}>
                            <input
                              type="checkbox"
                              checked={prefs.columns[k]}
                              onChange={() =>
                                updatePrefs({
                                  columns: { ...prefs.columns, [k]: !prefs.columns[k] },
                                })
                              }
                            />
                            <span>{COLUMN_LABELS[k]}</span>
                          </label>
                        ))}
                      </>
                    )}
                  </Menu>
                </div>
              </div>

              {selectedVins.length > 0 && (
                <div className="bulk-bar" role="region" aria-label="Bulk actions">
                  <span>{selectedVins.length} vehicle(s) selected</span>
                  <div className="bulk-bar__actions">
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={() =>
                        exportCsv(vehicles.filter((v) => selectedVins.includes(v.vin)))
                      }
                    >
                      <FaFileDownload aria-hidden="true" /> Export selected
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger btn--sm"
                      onClick={confirmBulkDelete}
                    >
                      <FaTrashAlt aria-hidden="true" /> Delete selected
                    </button>
                    <button
                      type="button"
                      className="btn btn--light btn--sm"
                      onClick={() => setSelectedVins([])}
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {filtering && (
                <p className="inventory__note">
                  Showing {filteredVehicles.length} of {vehicles.length} vehicles. Reset filters and default order to reorder vehicles.
                </p>
              )}

              <div className="table-card">
                <div className="table-scroll">
                  <table className="vtable">
                    <thead>
                      <tr>
                        <th scope="col" className="col-check">
                          <input
                            type="checkbox"
                            aria-label="Select all vehicles on this page"
                            checked={allOnPageSelected}
                            onChange={toggleSelectAllPage}
                          />
                        </th>
                        <th scope="col" className="col-order">
                          <button type="button" className="th-sort" onClick={() => toggleSort("order")}>
                            Order <SortIcon k="order" />
                          </button>
                        </th>
                        <th scope="col">
                          <button type="button" className="th-sort" onClick={() => toggleSort("title")}>
                            Vehicle <SortIcon k="title" />
                          </button>
                        </th>
                        {prefs.columns.stock && (
                          <th scope="col">
                            <button type="button" className="th-sort" onClick={() => toggleSort("stock")}>
                              Stock # <SortIcon k="stock" />
                            </button>
                          </th>
                        )}
                        {prefs.columns.vin && <th scope="col">VIN</th>}
                        {prefs.columns.price && (
                          <th scope="col">
                            <button type="button" className="th-sort" onClick={() => toggleSort("price")}>
                              Price <SortIcon k="price" />
                            </button>
                          </th>
                        )}
                        {prefs.columns.mileage && (
                          <th scope="col">
                            <button type="button" className="th-sort" onClick={() => toggleSort("mileage")}>
                              Mileage <SortIcon k="mileage" />
                            </button>
                          </th>
                        )}
                        {prefs.columns.date && (
                          <th scope="col">
                            <button type="button" className="th-sort" onClick={() => toggleSort("date")}>
                              Date <SortIcon k="date" />
                            </button>
                          </th>
                        )}
                        {prefs.columns.photos && <th scope="col">Photos</th>}
                        <th scope="col" className="col-actions">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {!loaded && vehicles.length === 0 ? (
                        [0, 1, 2, 3].map((i) => (
                          <tr key={i} className="vrow vrow--skeleton" aria-hidden="true">
                            <td colSpan={visibleColCount}>
                              <span />
                            </td>
                          </tr>
                        ))
                      ) : pagedVehicles.length === 0 ? (
                        <tr>
                          <td colSpan={visibleColCount} className="empty">
                            {filtering
                              ? "No vehicles match the active search or filters."
                              : "No vehicles yet. Click Add vehicle to list your first car."}
                          </td>
                        </tr>
                      ) : (
                        pagedVehicles.map((vehicle) => {
                          const index = vehicles.indexOf(vehicle);
                          const isEditing = editingVin === vehicle.vin;
                          const isSelected = selectedVins.includes(vehicle.vin);
                          const images = imagesOf(vehicle);
                          const primary = vehicle.primaryImageIndex ?? 0;
                          const cover = images[primary] ?? images[0];
                          const isBusy = busy === vehicle.vin;
                          const photoBusy = busy === `${vehicle.vin}-photos`;
                          const title = titleOf(vehicle);
                          const price = money(vehicle.cost);

                          return (
                            <React.Fragment key={vehicle.vin}>
                              <tr
                                id={`row-${vehicle.vin}`}
                                className={`vrow${isEditing ? " is-editing" : ""}${isSelected ? " is-selected" : ""}${isBusy ? " is-busy" : ""}`}
                              >
                                <td className="col-check">
                                  <input
                                    type="checkbox"
                                    aria-label={`Select ${title}`}
                                    checked={isSelected}
                                    onChange={() => toggleSelectVin(vehicle.vin)}
                                  />
                                </td>
                                <td className="col-order">
                                  <div className="order" role="group" aria-label={`Position ${index + 1} of ${vehicles.length}`}>
                                    <button
                                      type="button"
                                      className="icon-btn"
                                      onClick={() => withBusy(vehicle.vin, () => moveVehicle(index, "up"))}
                                      disabled={filtering || index === 0 || isBusy}
                                      aria-label={`Move ${title} up`}
                                      title="Move up"
                                    >
                                      <FaArrowUp aria-hidden="true" />
                                    </button>
                                    <span className="order__pos" aria-hidden="true">
                                      {index + 1}
                                    </span>
                                    <button
                                      type="button"
                                      className="icon-btn"
                                      onClick={() => withBusy(vehicle.vin, () => moveVehicle(index, "down"))}
                                      disabled={filtering || index === vehicles.length - 1 || isBusy}
                                      aria-label={`Move ${title} down`}
                                      title="Move down"
                                    >
                                      <FaArrowDown aria-hidden="true" />
                                    </button>
                                  </div>
                                </td>
                                <td className="col-vehicle">
                                  <div className="vehicle">
                                    <span className="vehicle__img">
                                      {cover ? (
                                        <img src={cover} alt="" loading="lazy" />
                                      ) : (
                                        <span className="vehicle__nophoto" title="No photo">
                                          <FaImage aria-hidden="true" />
                                        </span>
                                      )}
                                    </span>
                                    <span className="vehicle__text">
                                      <strong>{title}</strong>
                                      <small>
                                        {[
                                          vehicle.mileage && `${vehicle.mileage} mi`,
                                          vehicle.color,
                                          `${images.length} photo${images.length === 1 ? "" : "s"}`,
                                        ]
                                          .filter(Boolean)
                                          .join(" · ")}
                                      </small>
                                    </span>
                                  </div>
                                </td>
                                {prefs.columns.stock && (
                                  <td>{vehicle.stockNumber || <span className="muted">—</span>}</td>
                                )}
                                {prefs.columns.vin && <td className="mono">{vehicle.vin}</td>}
                                {prefs.columns.price && (
                                  <td className="col-price">
                                    {price || <span className="tag tag--warn">No price</span>}
                                  </td>
                                )}
                                {prefs.columns.mileage && (
                                  <td>{vehicle.mileage ? `${vehicle.mileage} mi` : <span className="muted">—</span>}</td>
                                )}
                                {prefs.columns.date && (
                                  <td>{vehicle.date || <span className="muted">—</span>}</td>
                                )}
                                {prefs.columns.photos && (
                                  <td>
                                    {images.length > 0 ? (
                                      <span className="tag tag--ok">{images.length}</span>
                                    ) : (
                                      <span className="tag tag--warn">0</span>
                                    )}
                                  </td>
                                )}
                                <td className="col-actions">
                                  <div className="row-actions">
                                    {isEditing ? (
                                      <button type="button" className="btn btn--light btn--sm" onClick={closeEditor}>
                                        <FaTimes aria-hidden="true" /> Close
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="btn btn--outline btn--sm"
                                        onClick={() => startEdit(vehicle.vin)}
                                      >
                                        <FaPen aria-hidden="true" /> Edit
                                      </button>
                                    )}
                                    <a
                                      className="icon-btn"
                                      href={siteUrl(vehicle)}
                                      target="_blank"
                                      rel="noopener"
                                      aria-label={`View ${title} on the website`}
                                      title="View on website"
                                    >
                                      <FaExternalLinkAlt aria-hidden="true" />
                                    </a>
                                    <button
                                      type="button"
                                      className="icon-btn icon-btn--danger"
                                      onClick={() => confirmDeleteVehicle(vehicle)}
                                      disabled={isBusy}
                                      aria-label={`Delete ${title}`}
                                      title="Delete vehicle"
                                    >
                                      <FaTrashAlt aria-hidden="true" />
                                    </button>
                                  </div>
                                </td>
                              </tr>

                              {isEditing && (
                                <tr className="vrow-edit">
                                  <td colSpan={visibleColCount}>
                                    <form
                                      className="editor"
                                      onSubmit={(e) => {
                                        e.preventDefault();
                                        withBusy(vehicle.vin, async () => {
                                          await editVehicle(vehicle.vin, editedFields as CarProps);
                                          closeEditorNow();
                                        });
                                      }}
                                      autoComplete="off"
                                    >
                                      <div className="field-grid">
                                        {FIELDS.map((f) => (
                                          <label key={f.key} className={`field${f.wide ? " field--wide" : ""}`}>
                                            <span className="field__label">{f.label}</span>
                                            <input
                                              type="text"
                                              id={`edit${f.id}`}
                                              name={`edit${f.id}`}
                                              inputMode={f.inputMode}
                                              className={f.mono ? "mono" : undefined}
                                              value={editValue(vehicle, f.key)}
                                              onChange={(e) =>
                                                setEditedFields((prev) => ({ ...prev, [f.key]: e.target.value }))
                                              }
                                            />
                                            {f.hint && <small className="field__hint">{f.hint}</small>}
                                          </label>
                                        ))}
                                      </div>

                                      <div className="photos">
                                        <div className="photos__head">
                                          <h3>Photos ({images.length})</h3>
                                          <small>
                                            Photo changes save immediately. The photo marked Main appears first on the site.
                                          </small>
                                        </div>
                                        <ul className="thumbs">
                                          {images.map((src, i) => (
                                            <li key={`${src}-${i}`} className={i === primary ? "is-primary" : undefined}>
                                              <img src={src} alt={`Photo ${i + 1}`} loading="lazy" />
                                              {i === primary && (
                                                <span className="thumbs__badge">
                                                  <FaStar aria-hidden="true" /> Main
                                                </span>
                                              )}
                                              <div className="thumbs__tools">
                                                <button
                                                  type="button"
                                                  className="icon-btn"
                                                  onClick={() => withBusy(vehicle.vin, () => handleReorderImage(vehicle, i, "up"))}
                                                  disabled={i === 0 || isBusy}
                                                  aria-label={`Move photo ${i + 1} earlier`}
                                                  title="Move earlier"
                                                >
                                                  <FaArrowLeft aria-hidden="true" />
                                                </button>
                                                <button
                                                  type="button"
                                                  className="icon-btn"
                                                  onClick={() => withBusy(vehicle.vin, () => handleReorderImage(vehicle, i, "down"))}
                                                  disabled={i === images.length - 1 || isBusy}
                                                  aria-label={`Move photo ${i + 1} later`}
                                                  title="Move later"
                                                >
                                                  <FaArrowRight aria-hidden="true" />
                                                </button>
                                                <button
                                                  type="button"
                                                  className="icon-btn"
                                                  onClick={() => withBusy(vehicle.vin, () => editVehicle(vehicle.vin, { primaryImageIndex: i }))}
                                                  disabled={i === primary || isBusy}
                                                  aria-label={`Set photo ${i + 1} as main`}
                                                  title="Set as main photo"
                                                >
                                                  <FaStar aria-hidden="true" />
                                                </button>
                                                <button
                                                  type="button"
                                                  className="icon-btn icon-btn--danger"
                                                  onClick={() => confirmDeleteImage(vehicle, i)}
                                                  disabled={isBusy}
                                                  aria-label={`Delete photo ${i + 1}`}
                                                  title="Delete photo"
                                                >
                                                  <FaTrashAlt aria-hidden="true" />
                                                </button>
                                              </div>
                                            </li>
                                          ))}
                                          <li className="thumbs__add">
                                            <label className={photoBusy ? "is-busy" : undefined}>
                                              <input
                                                type="file"
                                                accept="image/*"
                                                multiple
                                                onChange={(e) =>
                                                  withBusy(`${vehicle.vin}-photos`, () => handleEditAddImages(vehicle, e))
                                                }
                                              />
                                              <FaPlus aria-hidden="true" />
                                              <span>{photoBusy ? "Uploading…" : "Add photos"}</span>
                                            </label>
                                          </li>
                                        </ul>
                                      </div>

                                      <div className="form-actions">
                                        <button type="button" className="btn btn--light" onClick={closeEditor}>
                                          Cancel
                                        </button>
                                        <button type="submit" className="btn btn--primary" disabled={isBusy}>
                                          <FaCheck aria-hidden="true" /> {isBusy ? "Saving…" : "Save changes"}
                                        </button>
                                      </div>
                                    </form>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar */}
                {filteredVehicles.length > 0 && (
                  <div className="pager">
                    <span>
                      Showing{" "}
                      <strong>
                        {pageSize > 0 ? (safePage - 1) * pageSize + 1 : 1}–
                        {pageSize > 0
                          ? Math.min(safePage * pageSize, filteredVehicles.length)
                          : filteredVehicles.length}
                      </strong>{" "}
                      of <strong>{filteredVehicles.length}</strong>
                    </span>
                    <div className="pager__controls">
                      <select
                        className="select-sm"
                        aria-label="Rows per page"
                        value={pageSize}
                        onChange={(e) => updatePrefs({ pageSize: Number(e.target.value) })}
                      >
                        <option value={10}>10 / page</option>
                        <option value={25}>25 / page</option>
                        <option value={50}>50 / page</option>
                        <option value={0}>All rows</option>
                      </select>
                      {pageSize > 0 && totalPages > 1 && (
                        <>
                          <button
                            type="button"
                            className="icon-btn"
                            disabled={safePage <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            aria-label="Previous page"
                          >
                            <FaChevronLeft aria-hidden="true" />
                          </button>
                          <span>
                            Page {safePage} / {totalPages}
                          </span>
                          <button
                            type="button"
                            className="icon-btn"
                            disabled={safePage >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            aria-label="Next page"
                          >
                            <FaChevronRight aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= BLOG VIEW ================= */}
          {view === "blog" && (
            <div className="page">
              <BlogManager
                db={db}
                storage={storage}
                uploadFile={uploadFile}
                notify={notify}
                onDirtyChange={setBlogDirty}
                command={blogCommand}
                onChange={() => {
                  fetchPostsSummary();
                  logEvent("blog", "Updated blog content", "Saved or deleted a blog article");
                }}
              />
            </div>
          )}

          {/* ================= REPORTS VIEW ================= */}
          {view === "reports" && (
            <ReportsView
              vehicles={vehicles}
              postCounts={postCounts}
              onExportCsv={() => exportCsv()}
              onExportJson={exportBackupJson}
              onEditVehicle={openEditor}
            />
          )}

          {/* ================= ACTIVITY LOG VIEW ================= */}
          {view === "activity" && (
            <div className="page">
              <div className="page__head">
                <div>
                  <h1>
                    Activity & Audit Log <span className="count">{auditEntries.length}</span>
                  </h1>
                  <p className="page__sub">
                    Chronological record of authentication, inventory, blog, and export events.
                  </p>
                </div>
                <div className="page__actions">
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={exportAuditCsv}
                    disabled={auditEntries.length === 0}
                  >
                    <FaFileDownload aria-hidden="true" /> Export CSV
                  </button>
                  <button
                    type="button"
                    className="btn btn--light btn--sm danger-link"
                    disabled={auditEntries.length === 0}
                    onClick={() =>
                      setConfirmState({
                        title: "Clear activity log?",
                        body: "This removes all local audit entries stored in this browser. Inventory and blog records are untouched.",
                        confirmLabel: "Clear log",
                        danger: true,
                        onConfirm: () => {
                          setAuditEntries(clearAuditLog());
                          notify("Activity log cleared.");
                        },
                      })
                    }
                  >
                    <FaTrashAlt aria-hidden="true" /> Clear log
                  </button>
                </div>
              </div>

              <div className="toolbar">
                <div className="chips" role="group" aria-label="Filter by category">
                  {(["all", "vehicle", "blog", "auth", "system"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`chip${auditFilter === cat ? " is-on" : ""}`}
                      aria-pressed={auditFilter === cat}
                      onClick={() => setAuditFilter(cat)}
                    >
                      {cat[0].toUpperCase() + cat.slice(1)}
                    </button>
                  ))}
                </div>
                <label className="search">
                  <FaSearch aria-hidden="true" />
                  <span className="sr-only">Search activity log</span>
                  <input
                    type="search"
                    placeholder="Search actions, details, user…"
                    value={auditQuery}
                    onChange={(e) => setAuditQuery(e.target.value)}
                  />
                </label>
              </div>

              <section className="panel">
                {filteredAudit.length === 0 ? (
                  <p className="chart-empty">No matching activity entries found.</p>
                ) : (
                  <ul className="timeline">
                    {filteredAudit.map((e) => (
                      <li key={e.id} className="timeline__item">
                        <span className={`timeline__badge timeline__badge--${e.category}`}>
                          {e.category}
                        </span>
                        <div className="timeline__body">
                          <strong>{e.action}</strong>
                          <small>
                            {e.detail} · <span className="mono">{e.actor}</span>
                          </small>
                        </div>
                        <span className="timeline__time">{formatAuditTime(e.ts)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* ================= SETTINGS VIEW ================= */}
          {view === "settings" && (
            <SettingsView
              prefs={prefs}
              updatePrefs={updatePrefs}
              userEmail={actor}
              vehicleCount={vehicles.length}
              postCount={postRows.length}
              auditCount={auditEntries.length}
              onExportBackup={exportBackupJson}
              onClearAuditLog={() =>
                setConfirmState({
                  title: "Clear activity log?",
                  body: "Remove all local audit entries stored in this browser?",
                  confirmLabel: "Clear log",
                  danger: true,
                  onConfirm: () => {
                    setAuditEntries(clearAuditLog());
                    notify("Activity log cleared.");
                  },
                })
              }
              onNotify={notify}
              onLog={(action, detail) => logEvent("system", action, detail)}
            />
          )}
        </main>
      </div>

      {/* ================= ADD VEHICLE MODAL ================= */}
      <dialog
        ref={addDialog}
        className="modal"
        aria-labelledby="add-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className="modal__inner">
          <div className="modal__head">
            <h2 id="add-title">Add a vehicle</h2>
            <button
              type="button"
              className="icon-btn icon-btn--plain"
              onClick={() => addDialog.current?.close()}
              aria-label="Close"
            >
              <FaTimes aria-hidden="true" />
            </button>
          </div>
          <form
            id="add-vehicle-form"
            className="field-grid"
            onSubmit={(e) => {
              e.preventDefault();
              submitNewVehicle();
            }}
            autoComplete="off"
          >
            {FIELDS.map((f) => (
              <label key={f.key} className={`field${f.wide ? " field--wide" : ""}`}>
                <span className="field__label">
                  {f.label}
                  {f.required && <em> *</em>}
                </span>
                <input
                  type="text"
                  id={`add${f.id}`}
                  name={`add${f.id}`}
                  autoComplete="off"
                  inputMode={f.inputMode}
                  placeholder={f.placeholder}
                  required={f.required}
                  className={f.mono ? "mono" : undefined}
                  value={String(newVehicle[f.key] ?? "")}
                  onChange={(e) => setNewVehicle({ ...newVehicle, [f.key]: e.target.value })}
                />
                {f.hint && <small className="field__hint">{f.hint}</small>}
                {f.key === "vin" && (() => {
                  const vin = String(newVehicle.vin ?? "").trim();
                  const clash =
                    vin && vehicles.find((v) => v.vin.trim().toUpperCase() === vin.toUpperCase());
                  if (clash) return <small className="field__warn">Already listed: {titleOf(clash)}</small>;
                  if (vin && vin.length !== 17)
                    return <small className="field__hint">{vin.length} of 17 characters. Double-check it.</small>;
                  return null;
                })()}
              </label>
            ))}

            <div className="field field--wide">
              <span className="field__label">Photos</span>
              <label className={`dropzone${busy === "new-photos" ? " is-busy" : ""}`}>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  id="addImages"
                  name="addImages"
                  onChange={(e) => withBusy("new-photos", () => handleNewImagesUpload(e))}
                />
                <FaCloudUploadAlt aria-hidden="true" />
                <span>
                  {busy === "new-photos"
                    ? "Uploading…"
                    : newImages.length > 0
                    ? `${newImages.length} photo(s) ready. Choose again to replace them.`
                    : "Choose photos. The first one becomes the main photo."}
                </span>
              </label>
              {newImages.length > 0 && (
                <ul className="thumbs thumbs--small" style={{ marginTop: "0.5rem" }}>
                  {newImages.map((src, i) => (
                    <li key={src} className={i === 0 ? "is-primary" : undefined}>
                      <img src={src} alt={`New photo ${i + 1}`} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="form-actions field--wide">
              <button type="button" className="btn btn--light" onClick={() => addDialog.current?.close()}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn--primary"
                disabled={busy === "new" || busy === "new-photos"}
              >
                <FaPlus aria-hidden="true" /> {busy === "new" ? "Saving…" : "Add vehicle"}
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* ================= GLOBAL COMMAND PALETTE & CONFIRM ================= */}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={searchItems} />
      <ConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />

      {/* ================= TOASTS ================= */}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.kind}`} role={t.kind === "error" ? "alert" : "status"}>
            {t.kind === "error" ? <FaExclamationCircle aria-hidden="true" /> : <FaCheckCircle aria-hidden="true" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;
