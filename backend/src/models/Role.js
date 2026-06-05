const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Role = sequelize.define(
  "Role",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    name: {
      type: DataTypes.ENUM("admin", "manager", "user"),
      allowNull: false,
      // unique: true,
      // ENUM means only these 3 values are accepted — the DB enforces this
    },

    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "roles",
    updatedAt: false, // roles don't change, no need for updated_at
  },
);

module.exports = Role;
