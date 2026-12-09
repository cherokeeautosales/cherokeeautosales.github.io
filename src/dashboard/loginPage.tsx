import React, { useState } from "react";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import { FaEye, FaEyeSlash, FaLock } from "react-icons/fa";
import { useFirebase } from "./firebase";
import { appendAuditLog } from "./auditLog";

const MAX_ATTEMPTS = 5;

const LoginPage = ({ onLogin }: { onLogin: (email?: string) => void }) => {
  const navigate = useNavigate();
  const { auth } = useFirebase();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgOk, setMsgOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const setLoggedInCookie = () => {
    const expirationTime = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `isLoggedIn=true; expires=${expirationTime.toUTCString()}; path=/; SameSite=Lax${secure}`;
  };

  const handleLogin = async () => {
    if (attempts >= MAX_ATTEMPTS) {
      setMsgOk(false);
      setMsg("Too many failed attempts. Please wait a moment or reset your password.");
      return;
    }
    const cleanEmail = email.trim();
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      setLoggedInCookie();
      setAttempts(0);
      setMsgOk(true);
      setMsg("Signed in successfully.");
      appendAuditLog({
        category: "auth",
        action: "Signed in",
        detail: __DASH_PREVIEW__ ? "Preview session started" : "Staff session started",
        actor: cred.user?.email || cleanEmail,
      });
      onLogin(cred.user?.email || cleanEmail);
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Error signing in:", error);
      setAttempts((n) => n + 1);
      setMsgOk(false);
      setMsg("Invalid email or password. Please check your credentials and try again.");
    }
  };

  const handleReset = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setMsgOk(false);
      setMsg("Enter your staff email address first.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setMsgOk(true);
      setMsg(`Password reset instructions sent to ${cleanEmail}.`);
      appendAuditLog({
        category: "auth",
        action: "Password reset requested",
        detail: `Reset link sent to ${cleanEmail}`,
        actor: cleanEmail,
      });
    } catch (error) {
      console.error("Password reset error:", error);
      setMsgOk(false);
      setMsg("Could not send password reset email. Verify the email address and try again.");
    }
  };

  return (
    <div className="login-wrap">
      <main className="login">
        <div className="login__brand">
          <img src="/images/logo.png" alt="" width="46" height="46" />
          <span>
            <strong>Cherokee Auto Sales</strong>
            <small>Staff Operations Portal</small>
          </span>
        </div>

        <h1>{resetMode ? "Reset password" : "Sign in"}</h1>
        <p className="login__lead">
          {resetMode
            ? "We will email you a secure link to choose a new password."
            : "Manage dealership inventory, photos, blog articles, and reports."}
        </p>

        {__DASH_PREVIEW__ && (
          <div className="login__preview">
            <strong>Preview mode:</strong> In-memory sample data only.{" "}
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setEmail("preview@cherokee.test");
                setPassword("preview-only");
              }}
            >
              Fill preview credentials
            </button>
          </div>
        )}

        {msg && (
          <div className={`login__msg${msgOk ? " is-ok" : ""}`} role="alert">
            {msg}
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setMsg("");
            try {
              if (resetMode) await handleReset();
              else await handleLogin();
            } finally {
              setBusy(false);
            }
          }}
          id="login-form"
        >
          <label htmlFor="loginEmail">Email address</label>
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            id="loginEmail"
            name="loginEmail"
            placeholder="staff@cherokeeautosalestn.com"
          />

          {!resetMode && (
            <>
              <label htmlFor="loginPassword">Password</label>
              <div className="input-group">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  id="loginPassword"
                  name="loginPassword"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="input-group__toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
                </button>
              </div>
            </>
          )}

          <button type="submit" className="btn btn--primary login__submit" disabled={busy}>
            <FaLock aria-hidden="true" />{" "}
            {busy ? (resetMode ? "Sending…" : "Signing in…") : resetMode ? "Send reset link" : "Sign in"}
          </button>
        </form>

        <div className="login__foot">
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setResetMode((v) => !v);
              setMsg("");
            }}
          >
            {resetMode ? "Back to sign in" : "Forgot password?"}
          </button>
          <a className="login__back" href="/">
            Back to website
          </a>
        </div>
      </main>
    </div>
  );
};

export default LoginPage;
