const { Sequelize } = require("sequelize");

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 5432,
    dialect: "postgres",
    logging:
      process.env.NODE_ENV === "development"
        ? (sql) => console.log(`\x1b[34m[SQL]\x1b[0m ${sql}`) // blue SQL logs
        : false,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      // These apply globally to all models:
      timestamps: true, // auto-add createdAt, updatedAt
      underscored: true, // use snake_case columns (created_at not createdAt)
      freezeTableName: true, // don't auto-pluralize table names
    },
  },
);

module.exports = sequelize;
