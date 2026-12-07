import { config } from "../config.js";

const attempts = new Map();

export function loginRateLimit(req, res, next) {
  const key = req.ip || "unknown";
  const now = Date.now();
  const entry = attempts.get(key);

  if (!entry || now - entry.startedAt > config.rateLimit.windowMs) {
    attempts.set(key, { count: 1, startedAt: now });
    return next();
  }

  if (entry.count >= config.rateLimit.max) {
    const minutes = Math.ceil((entry.startedAt + config.rateLimit.windowMs - now) / 60000);
    return res.status(429).json({
      error: `Too many sign-in attempts. Try again in about ${Math.max(1, minutes)} minute(s).`,
    });
  }

  entry.count += 1;
  next();
}

export function clearLoginAttempts(req) {
  attempts.delete(req.ip || "unknown");
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (now - entry.startedAt > config.rateLimit.windowMs) attempts.delete(key);
  }
}, 5 * 60 * 1000).unref();
