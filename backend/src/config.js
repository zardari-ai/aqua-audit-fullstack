import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(here, "..");

dotenv.config({ path: path.join(backendRoot, ".env") });

const num = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const resolveData = (value, fallback) =>
  path.resolve(backendRoot, value || fallback);

export const config = {
  backendRoot,
  env: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  port: num(process.env.PORT, 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  sessionTtlHours: num(process.env.SESSION_TTL_HOURS, 24),
  cookieName: process.env.COOKIE_NAME || "aqua.sid",
  cookieSecure: String(process.env.COOKIE_SECURE).toLowerCase() === "true",
  dataDir: resolveData(process.env.DATA_DIR, "data"),
  dashboardFile: resolveData(process.env.DASHBOARD_FILE, "data/dashboard.json"),
  storeFile: resolveData(process.env.STORE_FILE, "data/store.json"),
  rateLimit: {
    max: num(process.env.RATE_LIMIT_MAX, 20),
    windowMs: num(process.env.RATE_LIMIT_WINDOW_MINUTES, 15) * 60 * 1000,
  },
  seed: {
    admin: {
      username: (process.env.SEED_ADMIN_USERNAME || "admin").toLowerCase(),
      password: process.env.SEED_ADMIN_PASSWORD || "admin123",
      name: process.env.SEED_ADMIN_NAME || "System administrator",
      role: "admin",
    },
    user: {
      username: (process.env.SEED_USER_USERNAME || "user").toLowerCase(),
      password: process.env.SEED_USER_PASSWORD || "user123",
      name: process.env.SEED_USER_NAME || "Water analyst",
      role: "user",
    },
  },
  frontendDist: path.resolve(backendRoot, "..", "frontend", "dist"),
};
