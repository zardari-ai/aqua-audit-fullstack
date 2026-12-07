import fs from "node:fs";
import path from "node:path";
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { attachUser } from "./middleware/auth.js";
import authRoutes from "./routes/auth.js";
import usersRoutes from "./routes/users.js";
import dashboardRoutes from "./routes/dashboard.js";
import activityRoutes from "./routes/activity.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: config.isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", "data:"],
              connectSrc: ["'self'"],
              fontSrc: ["'self'", "data:"],
              objectSrc: ["'none'"],
              frameAncestors: ["'none'"],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.use((req, res, next) => {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
    if (req.path === "/api/auth/logout") return next();
    if (!req.is("application/json")) {
      return res.status(415).json({ error: "Send JSON with Content-Type: application/json." });
    }
    next();
  });

  app.use("/api", attachUser);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "aqua-audit-api", env: config.env });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/users", usersRoutes);
  app.use("/api/activity", activityRoutes);

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (config.isProduction) {
    const indexFile = path.join(config.frontendDist, "index.html");
    if (fs.existsSync(indexFile)) {
      app.use(express.static(config.frontendDist, { index: false, maxAge: "1h" }));
      app.get("*", (_req, res) => {
        res.sendFile(indexFile);
      });
    } else {
      app.get("/", (_req, res) => {
        res
          .status(503)
          .type("text/plain")
          .send("Frontend build not found. Run `npm run build` from the project root.");
      });
    }
  }

  app.use((error, _req, res, _next) => {
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    res.status(status).json({
      error: status >= 500 ? "Unexpected server error." : error.message,
    });
  });

  return app;
}
