const { validationResult } = require("express-validator");

// This middleware runs AFTER the express-validator checks
// It collects all validation errors and sends them back
const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(422).json({
      error: "Validation failed",
      // Map errors to a clean array: [{ field: 'email', message: '...' }]
      errors: errors.array().map((e) => ({
        field: e.path,
        message: e.msg,
      })),
    });
  }

  next(); // no errors — proceed to the controller
};

module.exports = { validate };
