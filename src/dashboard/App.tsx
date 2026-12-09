import React, { Component, useEffect, useState, type FC, type ReactNode } from "react";
import { HashRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import LoginPage from "./loginPage";
import Dashboard from "./dashboard";
import FirebaseProvider, { useFirebase } from "./firebase";

const BASE_URL = import.meta.env.BASE_URL + "dashboard/";
export const genUrl = (path: string) => `${BASE_URL}${path}`;

interface AppProps {
  firebaseConfig: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId?: string;
  };
}

function hasSessionCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((cookie) => {
    const [name, value] = cookie.split("=");
    return name?.trim() === "isLoggedIn" && value?.trim() === "true";
  });
}

class DashboardErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unexpected error" };
  }

  componentDidCatch(error: Error) {
    console.error("Dashboard error boundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="login-wrap">
          <main className="login" role="alert">
            <h1>Something went wrong</h1>
            <p className="login__lead">
              The dashboard encountered an unexpected display error. Your saved inventory and blog data are safe.
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => window.location.reload()}
            >
              Reload dashboard
            </button>
            <a className="login__back" href="/">
              Back to the website
            </a>
          </main>
        </div>
      );
    }
    return this.props.children;
  }
}

const AuthGate: FC = () => {
  const { auth } = useFirebase();
  const [authState, setAuthState] = useState<"checking" | "in" | "out">("checking");
  const [userEmail, setUserEmail] = useState<string>("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserEmail(user.email || "");
        setAuthState("in");
      } else if (__DASH_PREVIEW__ && hasSessionCookie()) {
        setUserEmail("preview@cherokee.test");
        setAuthState("in");
      } else {
        setUserEmail("");
        setAuthState("out");
      }
    });
    return () => unsub();
  }, [auth]);

  const onLogin = (email?: string) => {
    if (email) setUserEmail(email);
    setAuthState("in");
  };

  const onLogout = () => {
    setUserEmail("");
    setAuthState("out");
  };

  if (authState === "checking") {
    return (
      <div className="login-wrap" aria-busy="true" aria-live="polite">
        <div className="auth-loader">
          <span className="spinner" aria-hidden="true" />
          <p>Verifying session…</p>
        </div>
      </div>
    );
  }

  const isLoggedIn = authState === "in";

  return (
    <Router>
      <Routes>
        <Route
          path=""
          element={
            isLoggedIn ? (
              <Dashboard onLogout={onLogout} userEmail={userEmail} />
            ) : (
              <Navigate to="login" replace />
            )
          }
        />
        <Route
          path="login"
          element={
            isLoggedIn ? (
              <Navigate to="/" replace />
            ) : (
              <LoginPage onLogin={onLogin} />
            )
          }
        />
        <Route path="*" element={<Navigate to="" replace />} />
      </Routes>
    </Router>
  );
};

const App: FC<AppProps> = ({ firebaseConfig }) => {
  return (
    <DashboardErrorBoundary>
      <FirebaseProvider config={firebaseConfig}>
        <AuthGate />
      </FirebaseProvider>
    </DashboardErrorBoundary>
  );
};

export default App;
