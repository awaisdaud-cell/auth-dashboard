const sequelize = require("../config/database");

// Import all models
const User = require("./User");
const Role = require("./Role");
const UserRole = require("./UserRole");
const AuditLog = require("./AuditLog");
const RefreshToken = require("./RefreshToken");

// ── Define Associations ────────────────────────────────────────────────────────

// Many-to-Many: User <-> Role  (through the junction table UserRole)
User.belongsToMany(Role, {
  through: UserRole, // use UserRole as the join table
  foreignKey: "user_id",
  otherKey: "role_id",
  as: "roles", // user.getRoles(), user.addRole(), user.hasRole()
});

Role.belongsToMany(User, {
  through: UserRole,
  foreignKey: "role_id",
  otherKey: "user_id",
  as: "users",
});

// One-to-Many: One User has many AuditLogs
User.hasMany(AuditLog, {
  foreignKey: "user_id",
  as: "auditLogs",
  onDelete: "SET NULL",
});
AuditLog.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

// One-to-Many: One User has many RefreshTokens (one per device/session)
User.hasMany(RefreshToken, {
  foreignKey: "user_id",
  as: "refreshTokens",
  onDelete: "CASCADE",
});
RefreshToken.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

// ── Sync Database ──────────────────────────────────────────────────────────────
// alter: true  → safely modify existing tables to match models (dev only)
// force: true  → DROP and recreate all tables (DANGEROUS — destroys data)
// In production, use proper migrations instead of sync

const syncDatabase = async () => {
  try {
    await sequelize.sync({ alter: true });
    console.log("All tables synced successfully.");
    await seedRoles(); // seed default roles after sync
  } catch (error) {
    console.error("Database sync failed:", error);
    process.exit(1);
  }
};

// ── Seed Default Roles ─────────────────────────────────────────────────────────
// These 3 roles must always exist in the DB
const seedRoles = async () => {
  const roles = [
    {
      name: "admin",
      description: "Full system access — manage users, roles, and settings",
    },
    { name: "manager", description: "Manage content and view reports" },
    {
      name: "user",
      description: "Standard access — view own profile and data",
    },
  ];

  for (const role of roles) {
    // findOrCreate: find it if it exists, create it if it doesn't
    // This is safe to run multiple times — won't create duplicates
    await Role.findOrCreate({
      where: { name: role.name },
      defaults: role,
    });
  }
  console.log("Default roles seeded.");
};

module.exports = {
  sequelize,
  User,
  Role,
  UserRole,
  AuditLog,
  RefreshToken,
  syncDatabase,
};
