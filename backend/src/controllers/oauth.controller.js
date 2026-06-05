const passport = require("../config/passport");
const tokenService = require("../services/token.service");

// ── Google OAuth ──────────────────────────────────────────────────────────────

// Step 1: Redirect user to Google
// passport.authenticate('google') builds the Google URL with:
//   client_id, redirect_uri, scope, response_type=code, state (CSRF token)
// and sends a 302 redirect to the browser
const googleLogin = passport.authenticate("google", {
  scope: ["profile", "email"],
  // prompt: 'select_account' forces Google to show account picker
  // even if user is already logged in — good UX for multi-account users
  prompt: "select_account",
});

// Step 2: Handle Google's callback after user grants permission
const googleCallback = (req, res, next) => {
  passport.authenticate("google", { session: false }, async (err, user) => {
    // session: false — we don't use Passport sessions, we use JWT

    if (err) {
      console.error("Google OAuth error:", err);
      return res.redirect(`${process.env.CLIENT_URL}/login?error=oauth_failed`);
    }
    if (!user) {
      return res.redirect(`${process.env.CLIENT_URL}/login?error=no_user`);
    }

    try {
      // Issue OUR JWT tokens — same as email/password login
      const accessToken = tokenService.generateAccessToken(user, user.roles);
      const refreshToken = tokenService.generateRefreshToken();
      await tokenService.saveRefreshToken(user.id, refreshToken, req);
      tokenService.setRefreshTokenCookie(res, refreshToken);

      // We can't send JSON here — this is a browser redirect
      // So we pass the access token as a URL parameter
      // The React frontend reads it from the URL and stores it
      // IMPORTANT: Use a short-lived temp token or a server-side session
      // for production — URL params can appear in logs/history
      // For this project, a query param is acceptable
      res.redirect(
        `${process.env.CLIENT_URL}/oauth/callback?token=${accessToken}`,
      );
    } catch (error) {
      next(error);
    }
  })(req, res, next);
};

// ── GitHub OAuth ──────────────────────────────────────────────────────────────

const githubLogin = passport.authenticate("github", {
  scope: ["user:email"],
});

const githubCallback = (req, res, next) => {
  passport.authenticate("github", { session: false }, async (err, user) => {
    if (err) {
      return res.redirect(`${process.env.CLIENT_URL}/login?error=oauth_failed`);
    }
    if (!user) {
      return res.redirect(`${process.env.CLIENT_URL}/login?error=no_user`);
    }

    try {
      const accessToken = tokenService.generateAccessToken(user, user.roles);
      const refreshToken = tokenService.generateRefreshToken();
      await tokenService.saveRefreshToken(user.id, refreshToken, req);
      tokenService.setRefreshTokenCookie(res, refreshToken);

      res.redirect(
        `${process.env.CLIENT_URL}/oauth/callback?token=${accessToken}`,
      );
    } catch (error) {
      next(error);
    }
  })(req, res, next);
};

module.exports = { googleLogin, googleCallback, githubLogin, githubCallback };
