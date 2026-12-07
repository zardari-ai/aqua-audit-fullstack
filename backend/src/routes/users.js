import { Router } from "express";
import { requireAdmin } from "../middleware/auth.js";
import {
  createUser,
  deleteUser,
  listUsers,
  resetDemoAccounts,
  resetPassword,
  setActive,
} from "../store.js";

const router = Router();
router.use(requireAdmin);

router.get("/", (_req, res) => {
  res.json({ users: listUsers() });
});

router.post("/", (req, res, next) => {
  try {
    const { name, username, role, password } = req.body || {};
    const user = createUser({ name, username, role, password }, req.user);
    res.status(201).json({ user, message: `Account @${user.username} created.` });
  } catch (error) {
    next(error);
  }
});

router.post("/reset-demo", (req, res, next) => {
  try {
    const users = resetDemoAccounts(req.user, req.sessionToken);
    res.json({ users, message: "Demo accounts restored and activity cleared." });
  } catch (error) {
    next(error);
  }
});

router.patch("/:id", (req, res, next) => {
  try {
    const { active } = req.body || {};
    if (typeof active !== "boolean") {
      return res.status(400).json({ error: "Send { active: true | false }." });
    }
    const user = setActive(req.params.id, active, req.user, req.sessionToken);
    res.json({
      user,
      message: `@${user.username} ${active ? "enabled" : "disabled"}.`,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/:id/password", (req, res, next) => {
  try {
    const { password } = req.body || {};
    const user = resetPassword(req.params.id, password, req.user, req.sessionToken);
    res.json({ user, message: `Password updated for @${user.username}.` });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", (req, res, next) => {
  try {
    const removed = deleteUser(req.params.id, req.user, req.sessionToken);
    res.json({ message: `Account @${removed.username} deleted.` });
  } catch (error) {
    next(error);
  }
});

export default router;
