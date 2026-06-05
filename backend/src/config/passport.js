const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const GitHubStrategy = require("passport-github2").Strategy;
const { User, Role } = require("../models/index");
const { logAction } = require("../services/audit.service");

// ── Helper: find or create OAuth user ────────────────────────────────────────
// Called by both Google and GitHub strategies
// "Upsert" = update if exists, insert if not
const findOrCreateOAuthUser = async (provider, profile, req) => {
  const email = profile.emails?.[0]?.value;

  if (!email) {
    throw new Error(`No email returned from ${provider}. Check OAuth scopes.`);
  }

  // 1. Try finding by OAuth provider + ID (fastest path — returning user)
  let user = await User.findOne({
    where: { oauth_provider: provider, oauth_id: profile.id },
    include: [{ model: Role, as: "roles", through: { attributes: [] } }],
  });

  if (user) {
    // Returning OAuth user — just update last_login
    await user.update({ last_login: new Date() });
    await logAction("oauth_login", {
      userId: user.id,
      req,
      metadata: { provider, oauth_id: profile.id },
    });
    return user;
  }

  // 2. Try finding by email (user may have signed up with email first)
  //    Link the OAuth provider to their existing account
  user = await User.findOne({ where: { email } });

  if (user) {
    // Merge: attach OAuth identity to existing local account
    await user.update({
      oauth_provider: provider,
      oauth_id: profile.id,
      avatar_url: profile.photos?.[0]?.value || user.avatar_url,
      last_login: new Date(),
    });
    // Re-fetch with roles
    await user.reload({
      include: [{ model: Role, as: "roles", through: { attributes: [] } }],
    });
    await logAction("oauth_login", {
      userId: user.id,
      req,
      metadata: { provider, merged: true },
    });
    return user;
  }

  // 3. Brand new user — create account from OAuth profile
  const newUser = await User.create({
    email,
    // Split display name into first/last
    first_name:
      profile.displayName?.split(" ")[0] || profile.username || "User",
    last_name: profile.displayName?.split(" ").slice(1).join(" ") || "",
    oauth_provider: provider,
    oauth_id: profile.id,
    avatar_url: profile.photos?.[0]?.value,
    is_active: true,
    last_login: new Date(),
    // password_hash intentionally NULL — no password for OAuth users
  });

  // Assign default 'user' role
  const userRole = await Role.findOne({ where: { name: "user" } });
  await newUser.addRole(userRole);

  // Re-fetch with roles included
  await newUser.reload({
    include: [{ model: Role, as: "roles", through: { attributes: [] } }],
  });

  await logAction("signup", {
    userId: newUser.id,
    req,
    metadata: { provider, oauth_id: profile.id },
  });

  return newUser;
};

// ── Google Strategy ───────────────────────────────────────────────────────────
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
      // passReqToCallback lets us access req inside the verify callback
      // Needed so we can log IP address in audit logs
      passReqToCallback: true,
      // scope defines what data we're requesting from Google
      scope: ["profile", "email"],
    },
    // verify callback — called after Google returns the user profile
    async (req, accessToken, refreshToken, profile, done) => {
      try {
        // accessToken  = Google's access token (we don't store this)
        // refreshToken = Google's refresh token (we don't store this)
        // profile      = { id, displayName, emails, photos, ... }
        const user = await findOrCreateOAuthUser("google", profile, req);
        // done(error, user) — pass user to the next step
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    },
  ),
);

// ── GitHub Strategy ───────────────────────────────────────────────────────────
passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: process.env.GITHUB_CALLBACK_URL,
      passReqToCallback: true,
      // 'user:email' scope is required — GitHub doesn't include email by default
      scope: ["user:email"],
    },
    async (req, accessToken, refreshToken, profile, done) => {
      try {
        const user = await findOrCreateOAuthUser("github", profile, req);
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    },
  ),
);

// ── Serialize / Deserialize ───────────────────────────────────────────────────
// Passport needs these for session-based auth, but since we use JWT
// we keep them minimal — just pass the user object through
passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

module.exports = passport;
