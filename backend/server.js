require("dotenv").config();
const express = require("express");
const https = require("https");
const http = require("http");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const helmet = require("helmet");
const logger = require("./src/config/logger");
const { syncDatabase } = require("./src/models/index");

const app = express();

// ── Security middleware ───────────────────────────────────────────────────────
app.use(
  helmet({
    // Tell browsers: always use HTTPS for this domain
    hsts: {
      maxAge: 31536000, // 1 year in seconds
      includeSubDomains: true,
      preload: true,
    },
  }),
);

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// HTTP request logging via winston
app.use(
  require("morgan")("combined", {
    stream: { write: (msg) => logger.info(msg.trim()) },
  }),
);

// ── Passport ──────────────────────────────────────────────────────────────────
const passport = require("./src/config/passport");
app.use(passport.initialize());

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/auth", require("./src/routes/auth.routes"));
app.use("/auth", require("./src/routes/oauth.routes"));
app.use("/api/users", require("./src/routes/user.routes"));
app.use("/api/dashboard", require("./src/routes/dashboard.routes"));
app.use("/api/admin", require("./src/routes/admin.routes"));

// Health check — also shows whether request came over mTLS
app.get("/health", (req, res) => {
  const cert = req.socket.getPeerCertificate?.();
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    protocol: req.socket.encrypted ? "HTTPS/mTLS" : "HTTP",
    client: cert?.subject?.CN || "anonymous",
  });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  logger.error("Unhandled error:", {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });
  res.status(err.status || 500).json({
    error:
      process.env.NODE_ENV === "production"
        ? "Internal Server Error"
        : err.message,
  });
});

// ── Start both servers ────────────────────────────────────────────────────────
const startServers = async () => {
  await syncDatabase();

  // ── Plain HTTP server (port 5000) ─────────────────────────────────────────
  // Used for: local development, OAuth callbacks (Google/GitHub redirect here)
  // OAuth providers don't support self-signed certs, so HTTP is needed for callbacks
  const HTTP_PORT = process.env.PORT || 5000;
  http.createServer(app).listen(HTTP_PORT, () => {
    logger.info(`HTTP  server running on http://localhost:${HTTP_PORT}`);
  });

  // ── HTTPS/mTLS server (port 5443) ─────────────────────────────────────────
  // Used for: all production API calls, enforces client certificate
  try {
    const { loadCerts, verifyClientCert } = require("./src/config/mtls");
    const tlsOptions = loadCerts();

    // Apply mTLS middleware to ALL requests on the HTTPS server
    // This runs AFTER the TLS handshake — Node already rejected uncertified clients
    // This middleware adds logging and extracts cert identity
    app.use(verifyClientCert);

    const HTTPS_PORT = process.env.HTTPS_PORT || 5443;
    https.createServer(tlsOptions, app).listen(HTTPS_PORT, () => {
      logger.info(
        `HTTPS/mTLS server running on https://localhost:${HTTPS_PORT}`,
      );
      logger.info("mTLS: Client certificates required on HTTPS port");
    });
  } catch (err) {
    logger.warn("mTLS server not started (certs missing):", err.message);
    logger.warn("Run: cd backend/certs && ./generate-certs.sh");
    logger.warn("Continuing with HTTP only...");
  }
};

startServers();

// Graceful shutdown
process.on("SIGTERM", () => {
  logger.info("SIGTERM received. Shutting down gracefully...");
  process.exit(0);
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled Rejection:", { reason });
});

// ── Additional security headers ───────────────────────────────────────────────
app.use((req, res, next) => {
  // Prevent MIME type sniffing
  res.setHeader("X-Content-Type-Options", "nosniff");

  // Don't allow this app to be embedded in iframes (clickjacking)
  res.setHeader("X-Frame-Options", "DENY");

  // XSS filter for older browsers
  res.setHeader("X-XSS-Protection", "1; mode=block");

  // Tell browsers: for the next year, ONLY use HTTPS for this domain
  res.setHeader(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains; preload",
  );

  // Restrict what origins can embed our resources
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';",
  );

  // Don't send our server tech stack in headers
  res.removeHeader("X-Powered-By");

  next();
});

// ── Redirect HTTP to HTTPS in production ──────────────────────────────────────
if (process.env.NODE_ENV === "production") {
  app.use((req, res, next) => {
    if (!req.secure) {
      return res.redirect(
        301,
        `https://${req.hostname}:${process.env.HTTPS_PORT}${req.url}`,
      );
    }
    next();
  });
}

module.exports = app;
