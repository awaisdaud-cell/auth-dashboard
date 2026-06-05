const bcrypt = require("bcryptjs");
const { body } = require("express-validator");
const { User, Role, AuditLog } = require("../models/index");

// ── GET /api/users/:id ─────────────────────────────────────────────────────────
// selfOrAdmin middleware already ran — safe to proceed
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id, {
      include: [{ model: Role, as: "roles", through: { attributes: [] } }],
    });

    if (!user) return res.status(404).json({ error: "User not found" });

    res.json({ user });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/users/:id ───────────────────────────────────────────────────────
// Users update their own profile (name, avatar)
// selfOrAdmin middleware ensures they can only edit themselves
const updateProfile = async (req, res, next) => {
  try {
    const { first_name, last_name, avatar_url } = req.body;

    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    await user.update({
      ...(first_name && { first_name }),
      ...(last_name && { last_name }),
      ...(avatar_url && { avatar_url }),
    });

    res.json({ message: "Profile updated", user });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/users/:id/password ─────────────────────────────────────────────
// Change own password — requires current password verification
const changePasswordValidation = [
  body("currentPassword").notEmpty().withMessage("Current password required"),
  body("newPassword")
    .isLength({ min: 8 })
    .withMessage("Min 8 characters")
    .matches(/[A-Z]/)
    .withMessage("Must contain uppercase")
    .matches(/[0-9]/)
    .withMessage("Must contain a number")
    .matches(/[!@#$%^&*]/)
    .withMessage("Must contain a special character"),
];

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findByPk(req.params.id);

    if (!user || !user.password_hash) {
      return res.status(400).json({
        error: "Password change not available for OAuth accounts",
      });
    }

    // Verify they know the current password before allowing change
    const match = await bcrypt.compare(currentPassword, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await user.update({ password_hash: newHash });

    res.json({ message: "Password changed successfully" });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/users/:id/login-history ──────────────────────────────────────────
const getLoginHistory = async (req, res, next) => {
  try {
    const logs = await AuditLog.findAll({
      where: {
        user_id: req.params.id,
        action: ["login_success", "login_failed", "logout", "oauth_login"],
      },
      order: [["created_at", "DESC"]],
      limit: 20,
      attributes: [
        "action",
        "status",
        "ip_address",
        "user_agent",
        "metadata",
        "created_at",
      ],
    });

    res.json({ loginHistory: logs });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getUserById,
  updateProfile,
  changePassword,
  changePasswordValidation,
  getLoginHistory,
};
