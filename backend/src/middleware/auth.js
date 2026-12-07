import { config } from "../config.js";
import { readSession } from "../store.js";

export function attachUser(req, _res, next) {
  const token = req.cookies?.[config.cookieName];
  const session = readSession(token);
  req.sessionToken = session ? token : null;
  req.user = session ? session.user : null;
  req.sessionRecord = session ? session.record : null;
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required." });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required." });
  }
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Administrator access required." });
  }
  next();
}
