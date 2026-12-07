import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import BrandMark from "../components/BrandMark.jsx";

const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO !== "false";

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  const signIn = async (user, pass) => {
    setError("");
    setBusy(true);
    try {
      await login(user, pass);
    } catch (err) {
      setError(err.message || "Sign-in failed.");
      setShake((count) => count + 1);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (busy) return;
    if (!username.trim() || !password) {
      setError("Enter a username and password.");
      setShake((count) => count + 1);
      return;
    }
    signIn(username.trim(), password);
  };

  const handleDemo = (user, pass) => {
    if (busy) return;
    setUsername(user);
    setPassword(pass);
    signIn(user, pass);
  };

  return (
    <div className="auth-screen">
      <div className="auth-panel">
        <section className="auth-brand">
          <div className="auth-brand-top">
            <BrandMark />
            <span className="auth-brand-name">
              Aqua Audit<small>Water intelligence</small>
            </span>
          </div>
          <h1>
            Water intelligence,
            <br />
            under account.
          </h1>
          <p className="auth-lede">
            The audited Pakistan water-stress dashboard opens through a role-based door:
            analysts explore the data, administrators manage who gets in.
          </p>
          <ul className="auth-points">
            <li>
              <strong>Two roles</strong>
              <span>Analyst view for the six dashboard pages; an administrator console on top.</span>
            </li>
            <li>
              <strong>Server-backed session</strong>
              <span>
                Sessions use HTTP-only cookies stored by the API, so deep links like{" "}
                <code>#/model</code> keep working after a reload.
              </span>
            </li>
            <li>
              <strong>One integrated stack</strong>
              <span>
                React frontend and Express API ship together with a shared dataset and a
                persistent account store.
              </span>
            </li>
          </ul>
          {SHOW_DEMO ? (
            <div className="auth-demo">
              <span className="auth-demo-label">One-click demo accounts</span>
              <button
                type="button"
                className="cred-chip"
                onClick={() => handleDemo("admin", "admin123")}
                disabled={busy}
              >
                <b>Administrator</b>
                <small>admin / admin123</small>
              </button>
              <button
                type="button"
                className="cred-chip"
                onClick={() => handleDemo("user", "user123")}
                disabled={busy}
              >
                <b>Analyst</b>
                <small>user / user123</small>
              </button>
            </div>
          ) : null}
        </section>

        <form
          className={`auth-card${shake ? " shake" : ""}`}
          onSubmit={handleSubmit}
          onAnimationEnd={() => setShake(0)}
          autoComplete="on"
          noValidate
        >
          <header className="auth-card-head">
            <p className="eyebrow">Secure entry</p>
            <h2>Sign in</h2>
            <p>Use your account, or start with a demo role.</p>
          </header>
          <label className="auth-field">
            Username
            <input
              type="text"
              name="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="e.g. admin"
              autoComplete="username"
              spellCheck="false"
              required
            />
          </label>
          <label className="auth-field">
            Password
            <span className="password-wrap">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Your password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="pass-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </span>
          </label>
          {error ? (
            <p className="auth-error" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn btn-primary auth-submit" type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in to dashboard"}
          </button>
          <p className="auth-note">
            <strong>Demo authentication.</strong> Passwords are hashed with scrypt on the
            API, sessions use HTTP-only cookies, and sign-in activity is recorded
            server-side. Change the seeded passwords before any real deployment.
          </p>
          <p className="auth-foot">Aqua Audit · Pakistan water stress</p>
        </form>
      </div>
    </div>
  );
}
