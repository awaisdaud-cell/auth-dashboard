const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const RefreshToken = sequelize.define(
  "RefreshToken",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },

    // We store a HASH of the token, not the token itself
    // Why? If the DB is breached, attackers can't use the hashed tokens
    token_hash: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },

    is_revoked: {
      type: DataTypes.BOOLEAN,
      defaultValue: false, // true = logged out or rotated
    },

    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },

    // Track which device/browser this token was issued to
    user_agent: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },

    ip_address: {
      type: DataTypes.STRING(45), // 45 chars supports IPv6
      allowNull: true,
    },
  },
  {
    tableName: "refresh_tokens",
    updatedAt: false,
  },
);

module.exports = RefreshToken;
