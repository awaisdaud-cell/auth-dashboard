const fs = require("fs");
const path = require("path");
const tls = require("tls");

// ── Load all certificates ─────────────────────────────────────────────────────
const certsDir = path.join(__dirname, "../../certs");

const loadCerts = () => {
  try {
    return {
      // Server's own certificate and key
      key: fs.readFileSync(path.join(certsDir, "server.key")),
      cert: fs.readFileSync(path.join(certsDir, "server.crt")),

      // CA certificate — used to verify client certificates
      // requestCert: true  → ask every client for their certificate
      // rejectUnauthorized: true → reject clients with no/invalid cert
      ca: fs.readFileSync(path.join(certsDir, "ca.crt")),
      requestCert: true,
      rejectUnauthorized: true,

      // Which TLS versions to allow
      // TLS 1.0 and 1.1 are deprecated and insecure
      minVersion: "TLSv1.2",

      // Modern cipher suites only — disable weak ones
      ciphers: [
        "ECDHE-ECDSA-AES256-GCM-SHA384",
        "ECDHE-RSA-AES256-GCM-SHA384",
        "ECDHE-ECDSA-AES128-GCM-SHA256",
        "ECDHE-RSA-AES128-GCM-SHA256",
      ].join(":"),
    };
  } catch (err) {
    console.error("Failed to load certificates:", err.message);
    console.error("Run: cd backend/certs && ./generate-certs.sh");
    process.exit(1);
  }
};

// ── Middleware: verify client certificate on each request ─────────────────────
// Even though Node rejects uncertified connections at TLS handshake,
// this middleware adds logging and extracts client identity
const verifyClientCert = (req, res, next) => {
  const cert = req.socket.getPeerCertificate();

  // Double-check: cert must be present and authorized
  if (!req.socket.authorized) {
    const reason = req.socket.authorizationError;
    console.warn("mTLS: Rejected unauthorized client:", {
      reason,
      ip: req.ip,
    });
    return res.status(401).json({
      error: "Client certificate required or invalid",
      reason: reason || "No certificate provided",
      code: "MTLS_REQUIRED",
    });
  }

  if (!cert || !cert.subject) {
    return res.status(401).json({
      error: "Client certificate missing",
      code: "MTLS_REQUIRED",
    });
  }

  // Attach client cert info to request for logging
  req.clientCert = {
    subject: cert.subject,
    issuer: cert.issuer,
    validFrom: cert.valid_from,
    validTo: cert.valid_to,
    serialNumber: cert.serialNumber,
    fingerprint: cert.fingerprint,
  };

  // Log which client connected
  console.log("mTLS: Client authenticated:", {
    cn: cert.subject.CN, // Common Name — e.g. "react-frontend"
    ip: req.ip,
    path: req.path,
  });

  next();
};

module.exports = { loadCerts, verifyClientCert };
