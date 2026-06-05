const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AuditLog = sequelize.define(
  "AuditLog",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    // NULL means the action was by an unauthenticated user (e.g. failed login)
    user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL", // keep the log even if user is deleted
    },

    // What happened?
    action: {
      type: DataTypes.ENUM(
        "login_success",
        "login_failed",
        "logout",
        "signup",
        "token_refresh",
        "password_change",
        "role_assigned",
        "role_removed",
        "account_deactivated",
        "oauth_login",
        "token_revoked",
      ),
      allowNull: false,
    },

    // Network info — useful for detecting suspicious activity
    ip_address: {
      type: DataTypes.STRING(45),
      allowNull: true,
    },

    user_agent: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },

    // success, failure, error
    status: {
      type: DataTypes.ENUM("success", "failure", "error"),
      defaultValue: "success",
    },

    // Flexible JSON field — store any extra context
    // e.g. { reason: "wrong password", attempts: 3 }
    // e.g. { role: "admin", assigned_by: "uuid..." }
    metadata: {
      type: DataTypes.JSONB, // JSONB = JSON stored as binary, faster queries
      allowNull: true,
      defaultValue: {},
    },
  },
  {
    tableName: "audit_logs",
    updatedAt: false, // logs are immutable — we never update them
  },
);

module.exports = AuditLog;
