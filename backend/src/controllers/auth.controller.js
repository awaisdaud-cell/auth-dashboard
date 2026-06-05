const bcrypt = require("bcryptjs");
const { body } = require("express-validator");
const { User, Role } = require("../models/index");
const tokenService = require("../services/token.service");
const auditService = require("../services/audit.service");

// ── Validation Rules ──────────────────────────────────────────────────────────
// Exported so routes can use them as middleware arrays
const signupValidation = [
  body("email").isEmail().withMessage("Valid email required").normalizeEmail(), // trims + lowercases

  body("password")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters")
    .matches(/[A-Z]/)
    .withMessage("Must contain an uppercase letter")
    .matches(/[0-9]/)
    .withMessage("Must contain a number")
    .matches(/[!@#$%^&*]/)
    .withMessage("Must contain a special character"),

  body("first_name")
    .trim()
    .notEmpty()
    .withMessage("First name is required")
    .isLength({ max: 100 })
    .withMessage("First name too long"),

  body("last_name")
    .trim()
    .notEmpty()
    .withMessage("Last name is required")
    .isLength({ max: 100 })
    .withMessage("Last name too long"),
];

const loginValidation = [
  body("email").isEmail().withMessage("Valid email required").normalizeEmail(),
  body("password").notEmpty().withMessage("Password is required"),
];

// ── SIGNUP ────────────────────────────────────────────────────────────────────
const signup = async (req, res, next) => {
  try {
    const { email, password, first_name, last_name } = req.body;

    // 1. Check if user already exists
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: "Email already registered" });
    }

    // 2. Hash the password
    // bcrypt.hash(password, saltRounds)
    // saltRounds=12 means 2^12 = 4096 iterations — slow by design
    // Slower = harder to brute-force
    const password_hash = await bcrypt.hash(password, 12);

    // 3. Create the user
    const user = await User.create({
      email,
      password_hash,
      first_name,
      last_name,
      oauth_provider: "local",
    });

    // 4. Assign default 'user' role
    const userRole = await Role.findOne({ where: { name: "user" } });
    await user.addRole(userRole); // Sequelize association method

    // 5. Log the signup event
    await auditService.logAction("signup", {
      userId: user.id,
      req,
      metadata: { email },
    });

    res.status(201).json({
      message: "Account created successfully",
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── LOGIN ─────────────────────────────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // 1. Find user (include their roles via the association)
    const user = await User.findOne({
      where: { email },
      include: [
        {
          model: Role,
          as: "roles",
          through: { attributes: [] }, // don't include junction table columns
        },
      ],
    });

    // 2. Check user exists AND password matches
    // IMPORTANT: We use the SAME generic error for both cases
    // "Email not found" vs "Wrong password" helps attackers enumerate accounts
    // Generic message: "Invalid credentials" reveals nothing
    if (!user || !user.password_hash) {
      await auditService.logAction("login_failed", {
        req,
        status: "failure",
        metadata: { email, reason: "user not found" },
      });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // bcrypt.compare hashes the attempt and compares — never decrypts
    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      await auditService.logAction("login_failed", {
        userId: user.id,
        req,
        status: "failure",
        metadata: { reason: "wrong password" },
      });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // 3. Check account is active
    if (!user.is_active) {
      return res
        .status(403)
        .json({ error: "Account deactivated. Contact admin." });
    }

    // 4. Generate tokens
    const accessToken = tokenService.generateAccessToken(user, user.roles);
    const refreshToken = tokenService.generateRefreshToken();

    // 5. Save refresh token hash in DB
    await tokenService.saveRefreshToken(user.id, refreshToken, req);

    // 6. Update last login timestamp
    await user.update({ last_login: new Date() });

    // 7. Set refresh token in HTTP-only cookie
    tokenService.setRefreshTokenCookie(res, refreshToken);

    // 8. Log success
    await auditService.logAction("login_success", {
      userId: user.id,
      req,
      metadata: { oauth_provider: "local" },
    });

    // 9. Send access token in response body
    // The client stores this in memory or localStorage
    res.json({
      message: "Login successful",
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        roles: user.roles.map((r) => r.name),
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── REFRESH ───────────────────────────────────────────────────────────────────
const refresh = async (req, res, next) => {
  try {
    // Refresh token arrives automatically via HTTP-only cookie
    const token = req.cookies.refreshToken;

    if (!token) {
      return res.status(401).json({ error: "Refresh token missing" });
    }

    // Verify the token exists in DB and isn't revoked/expired
    const storedToken = await tokenService.verifyRefreshToken(token);

    // Load user and their current roles
    const user = await User.findByPk(storedToken.user_id, {
      include: [{ model: Role, as: "roles", through: { attributes: [] } }],
    });

    if (!user || !user.is_active) {
      return res.status(401).json({ error: "User not found or inactive" });
    }

    // Issue a brand new access token with fresh role data
    const newAccessToken = tokenService.generateAccessToken(user, user.roles);

    // Token rotation: revoke old refresh token, issue new one
    // This limits the window an attacker can use a stolen refresh token
    const newRefreshToken = tokenService.generateRefreshToken();
    await tokenService.saveRefreshToken(user.id, newRefreshToken, req);
    tokenService.setRefreshTokenCookie(res, newRefreshToken);

    await auditService.logAction("token_refresh", { userId: user.id, req });

    res.json({ accessToken: newAccessToken });
  } catch (err) {
    if (err.message.includes("refresh token")) {
      return res.status(401).json({ error: err.message });
    }
    next(err);
  }
};

// ── LOGOUT ────────────────────────────────────────────────────────────────────
const logout = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;

    if (token) {
      // Revoke the refresh token in DB
      await tokenService.revokeRefreshToken(token);
      await auditService.logAction("logout", { userId: req.user?.userId, req });
    }

    // Clear the cookie from browser
    tokenService.clearRefreshTokenCookie(res);

    res.json({ message: "Logged out successfully" });
  } catch (err) {
    next(err);
  }
};

// ── GET CURRENT USER ──────────────────────────────────────────────────────────
const getMe = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.userId, {
      include: [{ model: Role, as: "roles", through: { attributes: [] } }],
    });

    if (!user) return res.status(404).json({ error: "User not found" });

    res.json({ user });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  signup,
  signupValidation,
  login,
  loginValidation,
  refresh,
  logout,
  getMe,
};
