const router = require("express").Router();
const dashController = require("../controllers/dashboard.controller");
const { verifyToken, requireRole } = require("../middleware/auth.middleware");

// All routes need a valid token
router.use(verifyToken);

// GET /api/dashboard — any authenticated user, but RESPONSE differs by role
router.get("/", dashController.getDashboard);

// GET /api/reports — admin or manager only
router.get(
  "/reports",
  requireRole(["admin", "manager"]),
  dashController.getReports,
);

module.exports = router;
