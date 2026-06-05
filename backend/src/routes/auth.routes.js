const router = require("express").Router();
const authController = require("../controllers/auth.controller");
const { validate } = require("../middleware/validate.middleware");
const { verifyToken } = require("../middleware/auth.middleware");

// Public routes — no token required
router.post(
  "/signup",
  authController.signupValidation, // 1. validate input
  validate, // 2. check for errors → 422 if any
  authController.signup, // 3. run the handler
);

router.post(
  "/login",
  authController.loginValidation,
  validate,
  authController.login,
);

// Cookie-authenticated route — no Bearer token needed
router.post("/refresh", authController.refresh);

// Protected route — must have valid access token
router.post("/logout", verifyToken, authController.logout);
router.get("/me", verifyToken, authController.getMe);

module.exports = router;
