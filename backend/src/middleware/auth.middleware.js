const jwt = require("jsonwebtoken");
const { User, Role } = require("../models/index");

// ── verifyToken ───────────────────────────────────────────────────────────────
// Validates the JWT access token on every protected request.
// Attaches decoded payload to req.user for downstream use.
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1]; // "Bearer <token>"

    if (!token) {
      return res.status(401).json({
        error: "Access token required",
        code: "NO_TOKEN",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
      issuer: "auth-dashboard",
      audience: "auth-dashboard-client",
    });

    // decoded = { userId, email, roles: ['admin'], iat, exp }
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        error: "Access token expired",
        code: "TOKEN_EXPIRED", // frontend uses this to trigger refresh
      });
    }
    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({
        error: "Invalid token",
        code: "INVALID_TOKEN",
      });
    }
    next(err);
  }
};

// ── requireRole ───────────────────────────────────────────────────────────────
// Usage:  requireRole(['admin'])
//         requireRole(['admin', 'manager'])  ← either role is enough
//
// Must come AFTER verifyToken in the middleware chain.
const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    const userRoles = req.user?.roles || [];

    // .some() = at least ONE of the user's roles is in the allowed list
    const permitted = allowedRoles.some((r) => userRoles.includes(r));

    if (!permitted) {
      return res.status(403).json({
        error: "Access denied",
        required: allowedRoles,
        yours: userRoles,
        code: "INSUFFICIENT_ROLE",
      });
    }

    next();
  };
};

// ── checkActive ───────────────────────────────────────────────────────────────
// Verifies the user hasn't been deactivated by an admin AFTER their token
// was issued. JWT doesn't know about post-issue bans — this DB check does.
//
// Use on sensitive endpoints (admin panel, role changes).
// Skip on lightweight endpoints to save DB round-trips.
const checkActive = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.userId, {
      attributes: ["id", "is_active"], // only fetch what we need
    });

    if (!user || !user.is_active) {
      return res.status(403).json({
        error: "Account deactivated. Contact an administrator.",
        code: "ACCOUNT_INACTIVE",
      });
    }

    next();
  } catch (err) {
    next(err);
  }
};

// ── selfOrAdmin ───────────────────────────────────────────────────────────────
// Allows a user to access their OWN resource OR an admin to access any.
// Usage: GET /api/users/:id/profile
// A user can view their own profile. Admin can view anyone's.
const selfOrAdmin = (req, res, next) => {
  const isAdmin = req.user.roles.includes("admin");
  const isSelf = req.user.userId === req.params.id;

  if (!isAdmin && !isSelf) {
    return res.status(403).json({
      error: "You can only access your own resources",
      code: "NOT_OWNER",
    });
  }

  next();
};

module.exports = { verifyToken, requireRole, checkActive, selfOrAdmin };
