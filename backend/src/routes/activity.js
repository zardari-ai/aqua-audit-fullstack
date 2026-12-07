import { Router } from "express";
import { requireAdmin } from "../middleware/auth.js";
import { listActivity } from "../store.js";

const router = Router();
router.use(requireAdmin);

router.get("/", (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  res.json({ events: listActivity(limit) });
});

export default router;
