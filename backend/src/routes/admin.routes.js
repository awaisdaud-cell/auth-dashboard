const router = require("express").Router();
const { body } = require("express-validator");
const adminCtrl = require("../controllers/admin.controller");
const {
  verifyToken,
  requireRole,
  checkActive,
} = require("../middleware/auth.middleware");
const { validate } = require("../middleware/validate.middleware");

// ── All admin routes: must be authenticated + admin role + account active ─────
// Chaining multiple middlewares — all must pass before the handler runs
router.use(verifyToken);
router.use(requireRole(["admin"]));
router.use(checkActive); // real-time DB check on ALL admin routes

// ── User management ───────────────────────────────────────────────────────────
router.get("/users", adminCtrl.getAllUsers);
router.get("/users/:id", adminCtrl.getUserById);

router.patch(
  "/users/:id/role",
  [
    body("role")
      .isIn(["admin", "manager", "user"])
      .withMessage("Role must be admin, manager, or user"),
  ],
  validate,
  adminCtrl.assignRole,
);

router.patch(
  "/users/:id/status",
  [
    body("is_active")
      .isBoolean()
      .withMessage("is_active must be true or false"),
  ],
  validate,
  adminCtrl.setUserStatus,
);

router.delete("/users/:id", adminCtrl.deleteUser);

// ── Audit logs ────────────────────────────────────────────────────────────────
router.get("/logs", adminCtrl.getAuditLogs);
router.get("/logs/stats", adminCtrl.getLogStats);

module.exports = router;
