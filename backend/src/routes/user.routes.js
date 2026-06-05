const router = require("express").Router();
const userController = require("../controllers/user.controller");
const {
  verifyToken,
  selfOrAdmin,
  checkActive,
} = require("../middleware/auth.middleware");
const { validate } = require("../middleware/validate.middleware");

// All user routes require a valid token
router.use(verifyToken);

// GET  /api/users/:id           — self or admin only
router.get("/:id", selfOrAdmin, userController.getUserById);

// PATCH /api/users/:id          — self or admin only
router.patch("/:id", selfOrAdmin, userController.updateProfile);

// PATCH /api/users/:id/password — self only (checkActive = real DB check)
router.patch(
  "/:id/password",
  selfOrAdmin,
  checkActive,
  userController.changePasswordValidation,
  validate,
  userController.changePassword,
);

// GET  /api/users/:id/login-history — self or admin
router.get("/:id/login-history", selfOrAdmin, userController.getLoginHistory);

module.exports = router;
