import fs from "node:fs";
import { Router } from "express";
import { config } from "../config.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const raw = fs.readFileSync(config.dashboardFile, "utf8");
const dashboard = JSON.parse(raw);
if (!Array.isArray(dashboard.districts) || !dashboard.overview) {
  throw new Error(`Dashboard payload is malformed: ${config.dashboardFile}`);
}

router.get("/", requireAuth, (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ dashboard });
});

export default router;
