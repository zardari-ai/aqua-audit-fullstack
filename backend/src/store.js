import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "./config.js";
import { hashPassword, verifyPassword } from "./auth/password.js";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const normalizeUsername = (value) => String(value || "").trim().toLowerCase();
const cleanName = (value) => String(value || "").trim().replace(/\s+/g, " ");
const nowIso = () => new Date().toISOString();

function seedUsers() {
  return [config.seed.admin, config.seed.user].map((seed) => {
    const { salt, hash } = hashPassword(seed.password);
    return {
      id: crypto.randomUUID(),
      username: normalizeUsername(seed.username),
      name: seed.name,
      role: seed.role,
      salt,
      hash,
      active: true,
      createdAt: nowIso(),
      lastLoginAt: null,
    };
  });
}

function freshStore() {
  return { version: 1, users: seedUsers(), sessions: {}, activity: [] };
}

function persist() {
  fs.mkdirSync(path.dirname(config.storeFile), { recursive: true });
  const tmp = `${config.storeFile}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, config.storeFile);
}

let data;
try {
  data = JSON.parse(fs.readFileSync(config.storeFile, "utf8"));
  if (!Array.isArray(data.users) || data.users.length === 0) data = freshStore();
  if (!data.sessions || typeof data.sessions !== "object") data.sessions = {};
  if (!Array.isArray(data.activity)) data.activity = [];
} catch {
  data = freshStore();
}
persist();

export const safeUser = (user) => ({
  id: user.id,
  username: user.username,
  name: user.name,
  role: user.role,
  active: user.active,
  createdAt: user.createdAt,
  lastLoginAt: user.lastLoginAt,
});

function log(actor, action, detail, ok = true) {
  data.activity.unshift({
    id: crypto.randomUUID(),
    at: nowIso(),
    actor,
    action,
    detail,
    ok,
  });
  if (data.activity.length > 500) data.activity.length = 500;
}

export function listUsers() {
  return [...data.users]
    .sort((a, b) =>
      a.role === b.role ? a.username.localeCompare(b.username) : a.role === "admin" ? -1 : 1
    )
    .map(safeUser);
}

export function listActivity(limit = 50) {
  return data.activity.slice(0, limit);
}

export function countActiveAdmins(excludeId = null) {
  return data.users.filter(
    (user) => user.role === "admin" && user.active && user.id !== excludeId
  ).length;
}

export function authenticate(usernameRaw, password) {
  const username = normalizeUsername(usernameRaw);
  const user = data.users.find((row) => row.username === username);
  const passwordOk = user ? verifyPassword(password, user.salt, user.hash) : false;

  if (!user || !passwordOk) {
    log("anonymous", "sign-in-failed", `Rejected @${username || "(blank)"}`, false);
    persist();
    throw new HttpError(401, "Invalid username or password.");
  }
  if (!user.active) {
    log(user.username, "sign-in-blocked", "Account is disabled", false);
    persist();
    throw new HttpError(403, "This account is disabled. Contact an administrator.");
  }

  user.lastLoginAt = nowIso();
  log(user.username, "sign-in", "Successful sign-in");
  persist();
  return safeUser(user);
}

export function createSession(userId) {
  const createdAt = Date.now();
  const token = crypto.randomBytes(32).toString("hex");
  data.sessions[token] = {
    userId,
    createdAt: new Date(createdAt).toISOString(),
    expiresAt: new Date(createdAt + config.sessionTtlHours * 3600 * 1000).toISOString(),
  };

  for (const [key, session] of Object.entries(data.sessions)) {
    if (Date.parse(session.expiresAt) <= createdAt) delete data.sessions[key];
  }

  persist();
  return token;
}

export function readSession(token) {
  if (!token) return null;
  const session = data.sessions[token];
  if (!session) return null;
  if (Date.parse(session.expiresAt) <= Date.now()) {
    delete data.sessions[token];
    persist();
    return null;
  }
  const user = data.users.find((row) => row.id === session.userId);
  if (!user || !user.active) {
    delete data.sessions[token];
    persist();
    return null;
  }
  return { user: safeUser(user), record: session };
}

export function destroySession(token) {
  if (token && data.sessions[token]) {
    delete data.sessions[token];
    persist();
  }
}

function revokeSessionsForUser(userId, exceptToken = null) {
  for (const [key, session] of Object.entries(data.sessions)) {
    if (session.userId === userId && key !== exceptToken) delete data.sessions[key];
  }
}

function assertUsername(username) {
  if (!/^[a-z0-9._-]{3,24}$/.test(username)) {
    throw new HttpError(
      400,
      "Username must be 3–24 characters: letters, numbers, dot, dash, underscore."
    );
  }
}

function assertPassword(password) {
  if (String(password || "").length < 6) {
    throw new HttpError(400, "Password must be at least 6 characters.");
  }
  if (String(password).length > 128) {
    throw new HttpError(400, "Password must be 128 characters or fewer.");
  }
}

export function createUser({ name, username, role, password }, actor) {
  const clean = {
    name: cleanName(name),
    username: normalizeUsername(username),
    role: role === "admin" ? "admin" : "user",
  };

  if (clean.name.length < 2) {
    throw new HttpError(400, "Enter a display name (at least 2 characters).");
  }
  if (clean.name.length > 40) {
    throw new HttpError(400, "Display name must be 40 characters or fewer.");
  }
  assertUsername(clean.username);
  assertPassword(password);
  if (data.users.some((row) => row.username === clean.username)) {
    throw new HttpError(409, `The username “${clean.username}” is already in use.`);
  }

  const { salt, hash } = hashPassword(password);
  const user = {
    id: crypto.randomUUID(),
    username: clean.username,
    name: clean.name,
    role: clean.role,
    salt,
    hash,
    active: true,
    createdAt: nowIso(),
    lastLoginAt: null,
  };
  data.users.push(user);
  log(actor.username, "account-created", `Created @${user.username} (${user.role})`);
  persist();
  return safeUser(user);
}

export function setActive(id, active, actor, currentToken) {
  const user = data.users.find((row) => row.id === id);
  if (!user) throw new HttpError(404, "Account not found.");
  if (user.id === actor.id && !active) {
    throw new HttpError(400, "You cannot disable the account you are signed in with.");
  }
  if (!active && user.role === "admin" && countActiveAdmins(user.id) === 0) {
    throw new HttpError(400, "Keep at least one active administrator.");
  }

  user.active = Boolean(active);
  if (!user.active) revokeSessionsForUser(user.id, currentToken);
  log(actor.username, user.active ? "account-enabled" : "account-disabled", `@${user.username}`);
  persist();
  return safeUser(user);
}

export function resetPassword(id, password, actor, currentToken) {
  assertPassword(password);
  const user = data.users.find((row) => row.id === id);
  if (!user) throw new HttpError(404, "Account not found.");

  const { salt, hash } = hashPassword(password);
  user.salt = salt;
  user.hash = hash;
  revokeSessionsForUser(user.id, currentToken);
  log(actor.username, "password-reset", `Reset password for @${user.username}`);
  persist();
  return safeUser(user);
}

export function deleteUser(id, actor, currentToken) {
  const user = data.users.find((row) => row.id === id);
  if (!user) throw new HttpError(404, "Account not found.");
  if (user.id === actor.id) {
    throw new HttpError(400, "You cannot delete the account you are signed in with.");
  }
  if (user.role === "admin" && user.active && countActiveAdmins(user.id) === 0) {
    throw new HttpError(400, "Keep at least one active administrator.");
  }

  revokeSessionsForUser(user.id, currentToken);
  data.users = data.users.filter((row) => row.id !== id);
  log(actor.username, "account-deleted", `Deleted @${user.username}`);
  persist();
  return { username: user.username };
}

export function resetDemoAccounts(actor, currentToken) {
  for (const seed of [config.seed.admin, config.seed.user]) {
    const username = normalizeUsername(seed.username);
    const existing = data.users.find((row) => row.username === username);
    const { salt, hash } = hashPassword(seed.password);
    if (existing) {
      existing.name = seed.name;
      existing.role = seed.role;
      existing.salt = salt;
      existing.hash = hash;
      existing.active = true;
      existing.lastLoginAt = null;
    } else {
      data.users.push({
        id: crypto.randomUUID(),
        username,
        name: seed.name,
        role: seed.role,
        salt,
        hash,
        active: true,
        createdAt: nowIso(),
        lastLoginAt: null,
      });
    }
  }

  const demoIds = new Set(
    data.users
      .filter((row) =>
        [config.seed.admin.username, config.seed.user.username].includes(row.username)
      )
      .map((row) => row.id)
  );
  for (const [token, session] of Object.entries(data.sessions)) {
    if (demoIds.has(session.userId) && token !== currentToken) delete data.sessions[token];
  }
  data.activity = [];
  log(actor.username, "demo-reset", "Restored the two demo accounts");
  persist();
  return listUsers();
}
