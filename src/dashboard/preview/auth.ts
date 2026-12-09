// Stand-in for "firebase/auth". Accepts only the preview test account.
export const PREVIEW_EMAIL = "preview@cherokee.test";
const PREVIEW_PASSWORD = "preview-only";

export interface PreviewUser {
  uid: string;
  email: string;
  displayName?: string;
}

export type Auth = {
  __preview: true;
  currentUser: PreviewUser | null;
};

const listeners = new Set<(user: PreviewUser | null) => void>();

const authInstance: Auth = {
  __preview: true,
  currentUser: null,
};

function hasPreviewCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => {
    const [k, v] = c.split("=");
    return k?.trim() === "isLoggedIn" && v?.trim() === "true";
  });
}

function notify() {
  listeners.forEach((cb) => cb(authInstance.currentUser));
}

export const getAuth = (): Auth => {
  if (!authInstance.currentUser && hasPreviewCookie()) {
    authInstance.currentUser = {
      uid: "preview-staff-1",
      email: PREVIEW_EMAIL,
      displayName: "Preview Staff",
    };
  }
  return authInstance;
};

export function onAuthStateChanged(auth: Auth, cb: (user: PreviewUser | null) => void) {
  if (!auth.currentUser && hasPreviewCookie()) {
    auth.currentUser = {
      uid: "preview-staff-1",
      email: PREVIEW_EMAIL,
      displayName: "Preview Staff",
    };
  }
  listeners.add(cb);
  const t = window.setTimeout(() => cb(auth.currentUser), 10);
  return () => {
    window.clearTimeout(t);
    listeners.delete(cb);
  };
}

export async function signInWithEmailAndPassword(auth: Auth, email: string, password: string) {
  await new Promise((r) => setTimeout(r, 300));
  if (email.trim().toLowerCase() !== PREVIEW_EMAIL || password !== PREVIEW_PASSWORD) {
    throw new Error("auth/invalid-credential (preview)");
  }
  const user: PreviewUser = {
    uid: "preview-staff-1",
    email: PREVIEW_EMAIL,
    displayName: "Preview Staff",
  };
  auth.currentUser = user;
  notify();
  return { user };
}

export async function sendPasswordResetEmail(_auth: Auth, email: string) {
  await new Promise((r) => setTimeout(r, 250));
  if (!email.trim().includes("@")) {
    throw new Error("auth/invalid-email");
  }
}

export async function signOut(auth: Auth) {
  await new Promise((r) => setTimeout(r, 150));
  auth.currentUser = null;
  notify();
}
