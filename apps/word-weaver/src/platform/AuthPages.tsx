import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import {
  ArrowRight,
  Feather,
  GraduationCap,
  Users,
  KeyRound,
} from "lucide-react";
import { api, requireClient } from "./api";
import { useSession } from "./session";
import { ErrorBox, Busy } from "./ui";
import { appBase, portalMode, portalPath } from "./portal-config";
export function SignIn({
  mode = "signin",
}: {
  mode?: "signin" | "activate" | "recover";
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState("");
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const destination =
    typeof location.state?.from === "string" &&
    location.state.from.startsWith("/") &&
    !location.state.from.startsWith("//")
      ? location.state.from
      : "/";
  if (loading) return <Busy />;
  if (session) return <Navigate to="/" replace />;
  if (portalMode) return (
    <section className="auth-form card">
      <span className="eyebrow">ZION outSchool</span>
      <h1>Your classroom writing space</h1>
      <p>Use your school account to open Word Weaver. You won’t need a second password.</p>
      <a className="button primary" href={portalPath}>Open student portal <ArrowRight size={17} /></a>
    </section>
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api.student(mode === "signin" ? "signin" : mode, {
        username,
        password,
        classCode: code,
        invitation: token,
        recoveryCode: token,
      });
      if (result.signInRequired)
        setMessage(
          "Your account is ready. Sign in with your username and password.",
        );
      else navigate(destination);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  };
  const teacher = async () => {
    setError(null);
    setBusy(true);
    try {
      sessionStorage.setItem("ww:return", destination);
      const result = await requireClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}${appBase}auth/callback` },
      });
      if (result.error) throw result.error;
    } catch (error) {
      setError(error);
      setBusy(false);
    }
  };
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <span className="eyebrow">A place for every voice</span>
        <h1>
          Great stories
          <br />
          grow together.
        </h1>
        <p>
          One idea becomes a scene. One scene becomes a world. Your next chapter
          starts here.
        </p>
        <div className="paper-art" aria-hidden="true">
          <Feather size={68} />
          <span>
            Once upon
            <br />a classroom…
          </span>
          <i />
        </div>
      </section>
      <section className="auth-form card">
        <span className="eyebrow">
          <KeyRound size={15} /> Your writing space
        </span>
        <h2>
          {mode === "activate"
            ? "Join your classroom"
            : mode === "recover"
              ? "Recover your account"
              : "Welcome back"}
        </h2>
        <p className="muted">
          {mode === "activate"
            ? "Use the invitation your teacher gave you."
            : mode === "recover"
              ? "Ask your teacher for a one-time recovery code."
              : "Sign in and pick up where the story left off."}
        </p>
        {Boolean(error) && <ErrorBox error={error} />}{" "}
        {message && (
          <div role="status" className="notice">
            {message} <Link to="/signin">Sign in</Link>
          </div>
        )}
        <form onSubmit={submit} className="form-stack">
          {mode === "activate" && (
            <label>
              Class code
              <input
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                required
                maxLength={20}
              />
            </label>
          )}
          {mode !== "signin" && (
            <label>
              {mode === "activate" ? "Invitation code" : "Recovery code"}
              <input
                autoComplete="off"
                value={token}
                onChange={(e) => setToken(e.target.value.trim())}
                required
                maxLength={40}
              />
            </label>
          )}
          <label>
            Student username
            <input
              aria-label="Student username"
              aria-describedby="username-help"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              required
              pattern="[a-z][a-z0-9_]{2,31}"
              minLength={3}
              maxLength={32}
            />
            <small id="username-help">
              3–32 letters, numbers or underscores; start with a letter.
            </small>
          </label>
          <label>
            {mode === "signin" ? "Password" : "Choose a password"}
            <input
              type="password"
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={12}
              maxLength={128}
            />
            {mode !== "signin" && (
              <small>
                Use at least 12 characters. A short phrase works well.
              </small>
            )}
          </label>
          <button className="button primary" disabled={busy}>
            {busy
              ? "Working…"
              : mode === "signin"
                ? "Student sign in"
                : mode === "activate"
                  ? "Activate my account"
                  : "Save new password"}
            <ArrowRight size={17} />
          </button>
        </form>
        {mode === "signin" ? (
          <>
            <div className="auth-links">
              <Link to="/activate">
                <Users size={15} /> First time here?
              </Link>
              <Link to="/recover">Forgot your password?</Link>
            </div>
            <div className="divider">
              <span>Teaching today?</span>
            </div>
            <button
              className="button secondary full"
              onClick={teacher}
              disabled={busy}
            >
              <GraduationCap size={18} /> Continue with Google
            </button>
          </>
        ) : (
          <Link className="text-button" to="/signin">
            Back to sign in
          </Link>
        )}
      </section>
    </div>
  );
}
export function Callback() {
  const { session, loading, error } = useSession();
  if (loading) return <Busy text="Opening your writing space…" />;
  if (error) return <ErrorBox error={error} />;
  const saved = sessionStorage.getItem("ww:return");
  const target =
    saved?.startsWith("/") && !saved.startsWith("//") ? saved : "/";
  return <Navigate to={session ? target : "/signin"} replace />;
}
