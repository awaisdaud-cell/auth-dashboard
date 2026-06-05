const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const User = sequelize.define(
  "User",
  {
    // ── Primary Key ──────────────────────────────────────────────────────────────
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4, // auto-generate a UUID like: 550e8400-e29b...
      primaryKey: true,
    },

    // ── Identity ─────────────────────────────────────────────────────────────────
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true, // no two users can share an email
      validate: {
        isEmail: true, // Sequelize validates email format before saving
        notEmpty: true,
      },
      set(value) {
        // Always store email in lowercase — "User@Gmail.com" == "user@gmail.com"
        this.setDataValue("email", value.toLowerCase().trim());
      },
    },

    // ── Authentication ────────────────────────────────────────────────────────────
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: true, // NULL for OAuth users (they don't have a password)
    },

    first_name: {
      type: DataTypes.STRING(100),
      allowNull: true,
      validate: { len: [1, 100] },
    },

    last_name: {
      type: DataTypes.STRING(100),
      allowNull: true,
      validate: { len: [1, 100] },
    },

    // ── OAuth Fields ──────────────────────────────────────────────────────────────
    // These are set when a user logs in via Google, GitHub, or Keycloak
    oauth_provider: {
      type: DataTypes.ENUM("google", "github", "keycloak", "local"),
      defaultValue: "local", // local = registered with email/password
    },

    oauth_id: {
      type: DataTypes.STRING(255),
      allowNull: true, // e.g. Google's user ID: "103456789012345678901"
      unique: true,
    },

    // ── Status & Tracking ─────────────────────────────────────────────────────────
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true, // false = banned/deactivated by admin
    },

    last_login: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    // ── Avatar ────────────────────────────────────────────────────────────────────
    avatar_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
  },
  {
    tableName: "users",
    // Virtual field — not stored in DB, computed on the fly
    // e.g. user.full_name => "John Doe"
  },
);

// ── Instance Methods ───────────────────────────────────────────────────────────
// These are methods you can call on a user object

User.prototype.toJSON = function () {
  // IMPORTANT: Never send password_hash to the client
  const values = { ...this.get() };
  delete values.password_hash;
  return values;
};

module.exports = User;
