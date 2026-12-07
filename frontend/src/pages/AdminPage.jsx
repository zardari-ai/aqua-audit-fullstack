import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { formatWhen, initials } from "../lib/format.js";

const ROLE_LABEL = { admin: "Administrator", user: "Analyst" };
const EMPTY_FORM = { name: "", username: "", role: "user", password: "" };

export default function AdminPage() {
  const { user, session, logout } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [formMessage, setFormMessage] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPass, setResetPass] = useState("");
  const [resetPass2, setResetPass2] = useState("");
  const [resetError, setResetError] = useState("");
  const dialogRef = useRef(null);
  const passRef = useRef(null);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const [usersPayload, activityPayload] = await Promise.all([
        api.get("/users"),
        api.get("/activity?limit=50"),
      ]);
      setUsers(usersPayload.users);
      setEvents(activityPayload.events);
    } catch (error) {
      if (error.status === 401) {
        await logout();
        return;
      }
      setLoadError(error.message || "Could not load the admin console.");
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action, successMessage) => {
    try {
      const payload = await action();
      toast(payload?.message || successMessage, "ok");
      await load();
      return true;
    } catch (error) {
      toast(error.message || "The change could not be saved.", "error");
      return false;
    }
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setFormMessage(null);
    try {
      const payload = await api.post("/users", form);
      setForm(EMPTY_FORM);
      setFormMessage({ kind: "ok", text: payload.message });
      toast(payload.message, "ok");
      await load();
    } catch (error) {
      setFormMessage({ kind: "error", text: error.message });
    }
  };

  const toggleUser = (row) =>
    run(
      () => api.patch(`/users/${row.id}`, { active: !row.active }),
      `@${row.username} ${row.active ? "disabled" : "enabled"}.`
    );

  const deleteUser = (row) => {
    if (!window.confirm(`Delete account @${row.username}? This cannot be undone.`)) return;
    run(() => api.delete(`/users/${row.id}`), `Account @${row.username} deleted.`);
  };

  const openReset = (row) => {
    setResetTarget(row);
    setResetPass("");
    setResetPass2("");
    setResetError("");
    dialogRef.current?.showModal();
    requestAnimationFrame(() => passRef.current?.focus());
  };

  const closeReset = () => {
    dialogRef.current?.close();
    setResetTarget(null);
  };

  const submitReset = async (event) => {
    event.preventDefault();
    if (!resetTarget) return;
    if (resetPass.length < 6) {
      setResetError("Password must be at least 6 characters.");
      return;
    }
    if (resetPass !== resetPass2) {
      setResetError("The two passwords do not match.");
      return;
    }
    try {
      const payload = await api.post(`/users/${resetTarget.id}/password`, {
        password: resetPass,
      });
      toast(payload.message, "ok");
      closeReset();
      await load();
    } catch (error) {
      setResetError(error.message);
    }
  };

  const resetDemo = () => {
    if (
      !window.confirm(
        "Restore the two demo accounts and clear all activity? Custom passwords for admin/user will be reset."
      )
    ) {
      return;
    }
    run(() => api.post("/users/reset-demo"), "Demo accounts restored.");
  };

  const activeCount = users.filter((row) => row.active).length;
  const adminCount = users.filter((row) => row.role === "admin").length;

  return (
    <section className="page active" id="page-admin">
      <section className="kpi-row" aria-label="Account indicators">
        <article className="kpi">
          <span>Total accounts</span>
          <strong>{users.length}</strong>
          <small>Stored on the API</small>
        </article>
        <article className="kpi accent">
          <span>Active accounts</span>
          <strong>{activeCount}</strong>
          <small>Can sign in now</small>
        </article>
        <article className="kpi">
          <span>Administrators</span>
          <strong>{adminCount}</strong>
          <small>Full console access</small>
        </article>
        <article className="kpi">
          <span>Activity events</span>
          <strong>{events.length}</strong>
          <small>Sign-ins and changes</small>
        </article>
      </section>

      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>Accounts</h3>
            <p>Manage roles, passwords, and access across the deployment.</p>
          </div>
          <span className="chip">{users.length} accounts</span>
        </header>
        <div className="table-wrap admin-table">
          <div className="admin-head">
            <span>Account</span>
            <span>Role</span>
            <span>Status</span>
            <span>Last sign-in</span>
            <span>Actions</span>
          </div>
          {loading ? (
            <p className="empty">Loading accounts…</p>
          ) : loadError ? (
            <p className="empty">{loadError}</p>
          ) : (
            users.map((row) => {
              const isSelf = row.id === user.id;
              return (
                <div className="admin-row" key={row.id}>
                  <div className="admin-account">
                    <span className="admin-avatar" data-role={row.role}>
                      {initials(row.name, row.username)}
                    </span>
                    <div>
                      <strong>
                        {row.name}
                        {isSelf ? <em className="you-tag">you</em> : null}
                      </strong>
                      <small>
                        @{row.username} · joined {formatWhen(row.createdAt)}
                      </small>
                    </div>
                  </div>
                  <span className={`role-badge role-${row.role}`}>
                    {ROLE_LABEL[row.role]}
                  </span>
                  <span className={`status-badge ${row.active ? "on" : "off"}`}>
                    {row.active ? "Active" : "Disabled"}
                  </span>
                  <span className="admin-when">{formatWhen(row.lastLoginAt)}</span>
                  <div className="admin-actions">
                    <button
                      className="btn btn-ghost btn-mini"
                      type="button"
                      onClick={() => openReset(row)}
                    >
                      Reset password
                    </button>
                    <button
                      className="btn btn-ghost btn-mini"
                      type="button"
                      disabled={isSelf}
                      onClick={() => toggleUser(row)}
                    >
                      {row.active ? "Disable" : "Enable"}
                    </button>
                    <button
                      className="btn btn-ghost btn-mini danger"
                      type="button"
                      disabled={isSelf}
                      onClick={() => deleteUser(row)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </article>

      <div className="grid one-two">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>Create account</h3>
              <p>New accounts can sign in immediately.</p>
            </div>
            <span className="chip">Admin only</span>
          </header>
          <form className="create-form" autoComplete="off" noValidate onSubmit={handleCreate}>
            <label className="auth-field">
              Display name
              <input
                type="text"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="e.g. Field analyst"
                maxLength="40"
                required
              />
            </label>
            <label className="auth-field">
              Username
              <input
                type="text"
                value={form.username}
                onChange={(event) => setForm({ ...form, username: event.target.value })}
                placeholder="e.g. field.analyst"
                maxLength="24"
                spellCheck="false"
                required
              />
            </label>
            <label className="auth-field">
              Role
              <select
                value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value })}
              >
                <option value="user">Analyst — dashboard only</option>
                <option value="admin">Administrator — full console</option>
              </select>
            </label>
            <label className="auth-field">
              Temporary password
              <input
                type="text"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                placeholder="At least 6 characters"
                minLength="6"
                required
              />
            </label>
            {formMessage ? (
              <p className="form-msg" data-kind={formMessage.kind} role="status">
                {formMessage.text}
              </p>
            ) : null}
            <button className="btn btn-primary" type="submit">
              Create account
            </button>
          </form>
        </article>

        <article className="card">
          <header className="card-head">
            <div>
              <h3>Sign-in activity</h3>
              <p>Latest events recorded by the API.</p>
            </div>
            <span className="chip">Audit trail</span>
          </header>
          <div className="activity-list">
            {events.length ? (
              events.slice(0, 24).map((event) => (
                <div
                  className={`activity-row ${event.ok ? "" : "fail"}`}
                  key={event.id}
                >
                  <span className="activity-dot" aria-hidden="true" />
                  <span className="activity-what">
                    <strong>{event.detail || event.action}</strong>
                    <small>
                      @{event.actor} · {formatWhen(event.at)}
                    </small>
                  </span>
                  <span className="activity-tag">{event.ok ? "ok" : "failed"}</span>
                </div>
              ))
            ) : (
              <p className="empty">No activity recorded yet.</p>
            )}
          </div>
        </article>
      </div>

      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>Session &amp; demo data</h3>
            <p>What this session is, and how to return to a clean demo state.</p>
          </div>
          <span className="chip">Server-backed</span>
        </header>
        <div className="session-list">
          <div className="session-row">
            <span>Signed in as</span>
            <strong>
              {user.name} <small>@{user.username}</small>
            </strong>
          </div>
          <div className="session-row">
            <span>Role</span>
            <strong>{ROLE_LABEL[user.role]}</strong>
          </div>
          <div className="session-row">
            <span>Session started</span>
            <strong>{formatWhen(session?.startedAt)}</strong>
          </div>
          <div className="session-row">
            <span>Session expires</span>
            <strong>{formatWhen(session?.expiresAt)}</strong>
          </div>
          <div className="session-row">
            <span>Storage</span>
            <strong>Server-side JSON store</strong>
          </div>
          <p className="note">
            Accounts and scrypt password hashes live in the API store; the browser only holds
            an HTTP-only session cookie. Use HTTPS, a strong seeded password, and a private
            data directory in production.
          </p>
        </div>
        <div className="session-actions">
          <button className="btn btn-ghost danger" type="button" onClick={resetDemo}>
            Reset demo accounts
          </button>
        </div>
      </article>

      <dialog className="modal" ref={dialogRef} onClose={() => setResetTarget(null)}>
        <form autoComplete="off" noValidate onSubmit={submitReset}>
          <p className="eyebrow">Administration</p>
          <h3>Reset password</h3>
          {resetTarget ? (
            <p className="modal-lede">
              Set a new password for {resetTarget.name} (@{resetTarget.username}).
            </p>
          ) : null}
          <label className="auth-field">
            New password
            <input
              ref={passRef}
              type="password"
              value={resetPass}
              onChange={(event) => setResetPass(event.target.value)}
              placeholder="At least 6 characters"
              minLength="6"
              required
            />
          </label>
          <label className="auth-field">
            Confirm new password
            <input
              type="password"
              value={resetPass2}
              onChange={(event) => setResetPass2(event.target.value)}
              placeholder="Repeat the password"
              minLength="6"
              required
            />
          </label>
          {resetError ? (
            <p className="auth-error" role="alert">
              {resetError}
            </p>
          ) : null}
          <div className="modal-actions">
            <button className="btn btn-ghost" type="button" onClick={closeReset}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit">
              Update password
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
