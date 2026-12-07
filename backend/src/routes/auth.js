import { Router } from "express";
import { config } from "../config.js";
import { authenticate, createSession, destroySession } from "../store.js";
import { loginRateLimit, clearLoginAttempts } from "../middleware/rateLimit.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax",
  secure: config.cookieSecure,
  path: "/",
  maxAge: config.sessionTtlHours * 3600 * 1000,
});

router.post("/login", loginRateLimit, (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password) {
      return res.status(400).json({ error: "Enter a username and password." });
    }

    const user = authenticate(username, password);
    const token = createSession(user.id);
    clearLoginAttempts(req);
    res.cookie(config.cookieName, token, cookieOptions());
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", (req, res) => {
  destroySession(req.sessionToken);
  res.clearCookie(config.cookieName, { ...cookieOptions(), maxAge: undefined });
  res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({
    user: req.user,
    session: {
      startedAt: req.sessionRecord?.createdAt || null,
      expiresAt: req.sessionRecord?.expiresAt || null,
    },
  });
});

export default router;
