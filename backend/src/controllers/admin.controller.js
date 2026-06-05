const { Op } = require("sequelize");
const { User, Role, UserRole, AuditLog } = require("../models/index");
const { logAction } = require("../services/audit.service");
const logger = require("../config/logger");

// ── GET /api/admin/users ──────────────────────────────────────────────────────
// Paginated, searchable, filterable user list
const getAllUsers = async (req, res, next) => {
  try {
    // Query params with safe defaults
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10); // cap at 50
    const search = req.query.search?.trim() || "";
    const role = req.query.role || null; // filter by role name
    const status = req.query.status || null; // 'active' | 'inactive'
    const offset = (page - 1) * limit;

    // ── Build WHERE clause dynamically ───────────────────────────────────────
    const where = {};

    if (search) {
      // Op.or = match ANY of these conditions
      // Op.iLike = case-insensitive LIKE (PostgreSQL-specific)
      where[Op.or] = [
        { email: { [Op.iLike]: `%${search}%` } },
        { first_name: { [Op.iLike]: `%${search}%` } },
        { last_name: { [Op.iLike]: `%${search}%` } },
      ];
    }

    if (status === "active") where.is_active = true;
    if (status === "inactive") where.is_active = false;

    // ── Role filter: filter through the association ───────────────────────────
    const includeRoles = {
      model: Role,
      as: "roles",
      through: { attributes: [] }, // don't include junction table columns
      // If filtering by role, add a WHERE on the Role model
      ...(role ? { where: { name: role } } : {}),
    };

    const { count, rows } = await User.findAndCountAll({
      where,
      include: [includeRoles],
      order: [["created_at", "DESC"]],
      limit,
      offset,
      distinct: true, // REQUIRED with include + count — prevents count inflation
    });

    logger.info("Admin: user list fetched", {
      adminId: req.user.userId,
      page,
      limit,
      search,
      role,
      status,
      resultCount: rows.length,
    });

    res.json({
      users: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit),
        hasNext: page < Math.ceil(count / limit),
        hasPrev: page > 1,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/admin/users/:id ──────────────────────────────────────────────────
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

// ── PATCH /api/admin/users/:id/role ──────────────────────────────────────────
// Replace a user's role completely (one role at a time for simplicity)
const assignRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body; // 'admin' | 'manager' | 'user'
    const adminId = req.user.userId;

    // Guard: admin cannot change their own role
    // If they demote themselves, they lose admin access immediately
    if (id === adminId) {
      return res.status(400).json({
        error: "You cannot change your own role",
      });
    }

    const targetUser = await User.findByPk(id, {
      include: [{ model: Role, as: "roles", through: { attributes: [] } }],
    });
    if (!targetUser) return res.status(404).json({ error: "User not found" });

    // Validate role exists
    const newRole = await Role.findOne({ where: { name: role } });
    if (!newRole) {
      return res.status(400).json({
        error: `Invalid role: ${role}`,
        valid: ["admin", "manager", "user"],
      });
    }

    const oldRoles = targetUser.roles.map((r) => r.name);

    // Remove ALL current roles then assign the new one
    // setRoles() is a Sequelize magic method from belongsToMany
    // It handles deletes + inserts in one operation
    await targetUser.setRoles([newRole]);

    await logAction("role_assigned", {
      userId: adminId,
      req,
      metadata: {
        targetUserId: id,
        targetEmail: targetUser.email,
        oldRoles,
        newRole: role,
      },
    });

    logger.info("Admin: role assigned", {
      adminId,
      targetUserId: id,
      oldRoles,
      newRole: role,
    });

    res.json({
      message: `Role updated to '${role}' for ${targetUser.email}`,
      user: { id: targetUser.id, email: targetUser.email, role },
    });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/admin/users/:id/status ────────────────────────────────────────
// Activate or deactivate a user account
const setUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body; // boolean
    const adminId = req.user.userId;

    // Guard: admin cannot deactivate themselves
    if (id === adminId) {
      return res.status(400).json({
        error: "You cannot deactivate your own account",
      });
    }

    if (typeof is_active !== "boolean") {
      return res.status(400).json({ error: "is_active must be a boolean" });
    }

    const user = await User.findByPk(id);
    if (!user) return res.status(404).json({ error: "User not found" });

    await user.update({ is_active });

    const action = is_active ? "account_activated" : "account_deactivated";

    await logAction(action, {
      userId: adminId,
      req,
      metadata: {
        targetUserId: id,
        targetEmail: user.email,
        changedBy: req.user.email,
      },
    });

    logger.warn(`Admin: user ${is_active ? "activated" : "deactivated"}`, {
      adminId,
      targetUserId: id,
      targetEmail: user.email,
    });

    // If deactivating: revoke all refresh tokens so active sessions end
    if (!is_active) {
      const { RefreshToken } = require("../models/index");
      await RefreshToken.update(
        { is_revoked: true },
        { where: { user_id: id, is_revoked: false } },
      );
    }

    res.json({
      message: `User ${is_active ? "activated" : "deactivated"} successfully`,
      user: { id: user.id, email: user.email, is_active },
    });
  } catch (err) {
    next(err);
  }
};

// ── DELETE /api/admin/users/:id ───────────────────────────────────────────────
// Hard delete — use with caution. Soft-delete (deactivate) is usually safer.
const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const adminId = req.user.userId;

    if (id === adminId) {
      return res
        .status(400)
        .json({ error: "You cannot delete your own account" });
    }

    const user = await User.findByPk(id);
    if (!user) return res.status(404).json({ error: "User not found" });

    // Log BEFORE deletion — after deletion, user row is gone
    await logAction("account_deactivated", {
      userId: adminId,
      req,
      metadata: {
        deletedUserId: id,
        deletedEmail: user.email,
        action: "hard_delete",
      },
    });

    // CASCADE in the DB handles: user_roles, refresh_tokens deletion
    // audit_logs uses SET NULL — logs are preserved for compliance
    await user.destroy();

    logger.warn("Admin: user hard-deleted", {
      adminId,
      deletedUserId: id,
      deletedEmail: user.email,
    });

    res.json({ message: `User ${user.email} permanently deleted` });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/admin/logs ───────────────────────────────────────────────────────
// Paginated, filterable audit log viewer
const getAuditLogs = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;

    // Optional filters
    const { action, status, userId, startDate, endDate } = req.query;

    const where = {};

    if (action) where.action = action;
    if (status) where.status = status;
    if (userId) where.user_id = userId;

    // Date range filter
    if (startDate || endDate) {
      where.created_at = {};
      if (startDate) where.created_at[Op.gte] = new Date(startDate);
      if (endDate) where.created_at[Op.lte] = new Date(endDate);
    }

    const { count, rows } = await AuditLog.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: "user",
          attributes: ["email", "first_name", "last_name"],
          required: false, // LEFT JOIN — keep logs even if user was deleted
        },
      ],
      order: [["created_at", "DESC"]],
      limit,
      offset,
    });

    res.json({
      logs: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit),
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/admin/logs/stats ─────────────────────────────────────────────────
// Quick summary stats for admin overview cards
const getLogStats = async (req, res, next) => {
  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Run all counts in parallel
    const [loginsToday, failedLoginsToday, newUsersThisWeek, totalLogs] =
      await Promise.all([
        AuditLog.count({
          where: {
            action: "login_success",
            created_at: { [Op.gte]: oneDayAgo },
          },
        }),
        AuditLog.count({
          where: {
            action: "login_failed",
            created_at: { [Op.gte]: oneDayAgo },
          },
        }),
        User.count({
          where: { created_at: { [Op.gte]: sevenDaysAgo } },
        }),
        AuditLog.count(),
      ]);

    res.json({
      loginsToday,
      failedLoginsToday,
      newUsersThisWeek,
      totalLogs,
      suspiciousActivity: failedLoginsToday > 10,
      // If >10 failed logins in 24h, flag for admin attention
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  assignRole,
  setUserStatus,
  deleteUser,
  getAuditLogs,
  getLogStats,
};
