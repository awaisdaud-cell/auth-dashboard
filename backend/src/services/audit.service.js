const { AuditLog } = require("../models/index");

// A simple helper to log any auth event
// Called from controllers — keeps controllers clean
const logAction = async (action, options = {}) => {
  const {
    userId = null,
    req = null,
    status = "success",
    metadata = {},
  } = options;

  try {
    await AuditLog.create({
      user_id: userId,
      action,
      status,
      ip_address: req ? req.headers["x-forwarded-for"] || req.ip : null,
      user_agent: req ? req.headers["user-agent"] : null,
      metadata,
    });
  } catch (err) {
    // Logging should NEVER crash the app — fail silently
    console.error("Audit log failed:", err.message);
  }
};

module.exports = { logAction };
