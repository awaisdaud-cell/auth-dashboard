const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const UserRole = sequelize.define(
  "UserRole",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: "users", // references the users table
        key: "id",
      },
      onDelete: "CASCADE", // if user is deleted, their role assignments are too
    },

    role_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: "roles",
        key: "id",
      },
      onDelete: "CASCADE",
    },

    assigned_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },

    assigned_by: {
      type: DataTypes.UUID, // which admin assigned this role
      allowNull: true,
    },
  },
  {
    tableName: "user_roles",
    timestamps: false, // we manage assigned_at manually
  },
);

module.exports = UserRole;
