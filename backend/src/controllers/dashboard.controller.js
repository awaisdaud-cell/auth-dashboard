const { User, Role, AuditLog } = require("../models/index");
const { Op, fn, col, literal } = require("sequelize");

// ── GET /api/dashboard ────────────────────────────────────────────────────────
// One endpoint — three different responses based on role.
// The role is already verified by middleware before this runs.
const getDashboard = async (req, res, next) => {
  try {
    const { userId, roles } = req.user;

    // Determine the highest privilege role
    // Order matters: admin > manager > user
    if (roles.includes("admin")) {
      return res.json(await getAdminDashboard(userId));
    }

    if (roles.includes("manager")) {
      return res.json(await getManagerDashboard(userId));
    }

    // Default: user role
    return res.json(await getUserDashboard(userId));
  } catch (err) {
    next(err);
  }
};

// ── Admin dashboard data ──────────────────────────────────────────────────────
const getAdminDashboard = async (adminId) => {
  // Run all queries in parallel with Promise.all — much faster than sequential
  const [totalUsers, activeUsers, recentLogins, roleDistribution] =
    await Promise.all([
      // Total registered users
      User.count(),

      // Currently active users
      User.count({ where: { is_active: true } }),

      // Last 5 login events across all users
      AuditLog.findAll({
        where: { action: "login_success" },
        order: [["created_at", "DESC"]],
        limit: 5,
        include: [
          {
            model: User,
            as: "user",
            attributes: ["email", "first_name", "last_name"],
          },
        ],
      }),

      // Count users per role — for a stats bar chart
      User.findAll({
        include: [
          {
            model: Role,
            as: "roles",
            through: { attributes: [] },
            attributes: ["name"],
          },
        ],
        attributes: ["id"],
      }),
    ]);

  // Process role distribution manually since Sequelize join aggregation is complex
  const roleCounts = { admin: 0, manager: 0, user: 0 };
  roleDistribution.forEach((u) => {
    u.roles.forEach((r) => {
      roleCounts[r.name] = (roleCounts[r.name] || 0) + 1;
    });
  });

  return {
    role: "admin",
    stats: {
      totalUsers,
      activeUsers,
      inactiveUsers: totalUsers - activeUsers,
      roleDistribution: roleCounts,
    },
    recentLogins: recentLogins.map((log) => ({
      user: log.user
        ? `${log.user.first_name} ${log.user.last_name}`
        : "Unknown",
      email: log.user?.email,
      ip: log.ip_address,
      time: log.created_at,
    })),
    // What sections the frontend should show
    permissions: {
      canManageUsers: true,
      canViewLogs: true,
      canAssignRoles: true,
      canViewReports: true,
    },
  };
};

// ── Manager dashboard data ────────────────────────────────────────────────────
const getManagerDashboard = async (managerId) => {
  const [totalUsers, recentSignups] = await Promise.all([
    User.count({ where: { is_active: true } }),

    // Recent signups — managers can see who joined
    User.findAll({
      order: [["created_at", "DESC"]],
      limit: 5,
      attributes: [
        "email",
        "first_name",
        "last_name",
        "created_at",
        "oauth_provider",
      ],
    }),
  ]);

  return {
    role: "manager",
    stats: {
      totalActiveUsers: totalUsers,
    },
    recentSignups,
    permissions: {
      canManageUsers: false,
      canViewLogs: false,
      canAssignRoles: false,
      canViewReports: true, // managers CAN view reports
    },
  };
};

// ── User dashboard data ───────────────────────────────────────────────────────
const getUserDashboard = async (userId) => {
  // User only sees their own data
  const [user, loginHistory] = await Promise.all([
    User.findByPk(userId, {
      attributes: [
        "id",
        "email",
        "first_name",
        "last_name",
        "created_at",
        "last_login",
        "oauth_provider",
        "avatar_url",
      ],
      include: [{ model: Role, as: "roles", through: { attributes: [] } }],
    }),

    // Their own last 5 login events
    AuditLog.findAll({
      where: { user_id: userId, action: "login_success" },
      order: [["created_at", "DESC"]],
      limit: 5,
      attributes: ["ip_address", "user_agent", "created_at"],
    }),
  ]);

  return {
    role: "user",
    profile: user,
    loginHistory,
    permissions: {
      canManageUsers: false,
      canViewLogs: false,
      canAssignRoles: false,
      canViewReports: false,
    },
  };
};

// ── GET /api/reports ──────────────────────────────────────────────────────────
// Accessible by admin and manager only (middleware enforces this)
const getReports = async (req, res, next) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [loginStats, failedLogins, newUsers] = await Promise.all([
      // Logins per day for the last 7 days
      AuditLog.findAll({
        where: {
          action: "login_success",
          created_at: { [Op.gte]: sevenDaysAgo },
        },
        attributes: [
          [fn("DATE", col("created_at")), "date"],
          [fn("COUNT", col("id")), "count"],
        ],
        group: [fn("DATE", col("created_at"))],
        order: [[fn("DATE", col("created_at")), "ASC"]],
        raw: true,
      }),

      // Failed logins — security monitoring
      AuditLog.count({
        where: {
          action: "login_failed",
          created_at: { [Op.gte]: sevenDaysAgo },
        },
      }),

      // New users this week
      User.count({
        where: { created_at: { [Op.gte]: sevenDaysAgo } },
      }),
    ]);

    res.json({ loginStats, failedLogins, newUsers });
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboard, getReports };
