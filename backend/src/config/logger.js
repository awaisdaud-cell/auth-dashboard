const winston = require("winston");
const path = require("path");

// ── Custom log format ─────────────────────────────────────────────────────────
// Every line: { timestamp, level, message, ...meta }
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.errors({ stack: true }), // include stack trace on errors
  winston.format.json(), // output as JSON — parseable by log tools
);

// ── Console format (dev only) ─────────────────────────────────────────────────
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: "HH:mm:ss" }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    // e.g.  09:23:45 info  User logged in { userId: '123' }
    const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : "";
    return `${timestamp} ${level.padEnd(7)} ${message} ${metaStr}`;
  }),
);

// ── Transports (output destinations) ─────────────────────────────────────────
const transports = [
  // All logs (info and above) → combined.log
  new winston.transports.File({
    filename: path.join(__dirname, "../../logs/combined.log"),
    level: "info",
    format: logFormat,
    maxsize: 10 * 1024 * 1024, // rotate at 10MB
    maxFiles: 5, // keep last 5 rotated files
  }),

  // Errors only → error.log (faster to scan when something breaks)
  new winston.transports.File({
    filename: path.join(__dirname, "../../logs/error.log"),
    level: "error",
    format: logFormat,
    maxsize: 10 * 1024 * 1024,
    maxFiles: 5,
  }),
];

// Add colorized console output in development
if (process.env.NODE_ENV !== "production") {
  transports.push(
    new winston.transports.Console({
      level: "debug",
      format: consoleFormat,
    }),
  );
}

// ── Create the logger ─────────────────────────────────────────────────────────
const logger = winston.createLogger({
  level: "info", // minimum level to log
  transports,
  // Prevent Winston from crashing the app if logging itself fails
  exitOnError: false,
});

module.exports = logger;
