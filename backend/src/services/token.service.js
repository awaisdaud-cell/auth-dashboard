const jwt = require("jsonwebtoken");
const crypto = require("crypto"); // built-in Node.js module
const { RefreshToken } = require("../models/index");

// ── Access Token ──────────────────────────────────────────────────────────────
// Short-lived (15 min). Sent in every API request header.
// Stateless — backend doesn't store it anywhere.
// If stolen, it expires quickly.

const generateAccessToken = (user, roles) => {
  const payload = {
    // What we embed in the token — readable but tamper-proof
    userId: user.id,
    email: user.email,
    roles: roles.map((r) => r.name), // e.g. ['admin', 'user']
  };

  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRY || "15m",
    issuer: "auth-dashboard", // identifies who issued the token
    audience: "auth-dashboard-client",
  });
};

// ── Refresh Token ─────────────────────────────────────────────────────────────
// Long-lived (7 days). Stored in HTTP-only cookie.
// Stateful — we store a hash of it in the DB so we can revoke it.
// Used ONLY to get a new access token, never for API calls.

const generateRefreshToken = () => {
  // crypto.randomBytes gives a cryptographically secure random value
  // This is much safer than Math.random()
  return crypto.randomBytes(64).toString("hex");
  // Result: a 128-char hex string like "a3f9b2c1..."
};

const hashToken = (token) => {
  // SHA-256 hash — fast, one-way, deterministic
  // Same token always produces same hash — lets us look it up in DB
  return crypto.createHash("sha256").update(token).digest("hex");
};

// ── Save Refresh Token to DB ──────────────────────────────────────────────────
const saveRefreshToken = async (userId, token, req) => {
  const tokenHash = hashToken(token);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7 days from now

  // Revoke all previous tokens for this user on this device
  // This prevents accumulation of stale tokens
  await RefreshToken.update(
    { is_revoked: true },
    { where: { user_id: userId, is_revoked: false } },
  );

  // Save the new token hash
  await RefreshToken.create({
    user_id: userId,
    token_hash: tokenHash,
    expires_at: expiresAt,
    ip_address: req.ip,
    user_agent: req.headers["user-agent"],
  });

  return tokenHash;
};

// ── Verify Refresh Token ──────────────────────────────────────────────────────
const verifyRefreshToken = async (token) => {
  const tokenHash = hashToken(token);

  const storedToken = await RefreshToken.findOne({
    where: {
      token_hash: tokenHash,
      is_revoked: false,
    },
  });

  if (!storedToken) {
    throw new Error("Invalid or revoked refresh token");
  }

  // Check if it has expired (DB-level check, in addition to the date field)
  if (new Date() > storedToken.expires_at) {
    await storedToken.update({ is_revoked: true });
    throw new Error("Refresh token expired");
  }

  return storedToken;
};

// ── Revoke Refresh Token ──────────────────────────────────────────────────────
// Called on logout
const revokeRefreshToken = async (token) => {
  const tokenHash = hashToken(token);
  await RefreshToken.update(
    { is_revoked: true },
    { where: { token_hash: tokenHash } },
  );
};

// ── Set Refresh Token Cookie ──────────────────────────────────────────────────
const setRefreshTokenCookie = (res, token) => {
  res.cookie("refreshToken", token, {
    httpOnly: true, // JS cannot read this cookie (XSS protection)
    secure: process.env.NODE_ENV === "production", // HTTPS only in prod
    sameSite: "strict", // CSRF protection — cookie not sent on cross-site requests
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
    path: "/auth/refresh", // cookie only sent to this specific endpoint
  });
};

// ── Clear Refresh Token Cookie ────────────────────────────────────────────────
const clearRefreshTokenCookie = (res) => {
  res.clearCookie("refreshToken", { path: "/auth/refresh" });
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  saveRefreshToken,
  verifyRefreshToken,
  revokeRefreshToken,
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
};
