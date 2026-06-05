const keycloakService = require("../services/keycloak.service");
const tokenService = require("../services/token.service");
const auditService = require("../services/audit.service");
const { User, Role } = require("../models/index");

// In-memory store for PKCE state during the OAuth dance
// Key: state value   Value: { codeVerifier, createdAt }
// In production: use Redis so this survives server restarts
const pkceStore = new Map();

// Clean up expired PKCE entries (older than 10 minutes)
const cleanPkceStore = () => {
  const tenMinutes = 10 * 60 * 1000;
  const now = Date.now();
  for (const [key, value] of pkceStore.entries()) {
    if (now - value.createdAt > tenMinutes) {
      pkceStore.delete(key);
    }
  }
};
setInterval(cleanPkceStore, 5 * 60 * 1000); // run every 5 minutes

// ── Step 1: Redirect to Keycloak ──────────────────────────────────────────────
const keycloakLogin = async (req, res, next) => {
  try {
    const { codeVerifier, codeChallenge, state } =
      keycloakService.generatePKCE();

    // Store the code_verifier mapped to the state value
    // We'll retrieve it in the callback using the state
    pkceStore.set(state, {
      codeVerifier,
      createdAt: Date.now(),
    });

    // Build the Keycloak authorization URL
    const authUrl = await keycloakService.getAuthorizationUrl(
      codeChallenge,
      state,
    );

    // Redirect browser to Keycloak login page
    res.redirect(authUrl);
  } catch (err) {
    console.error("Keycloak login initiation failed:", err);
    res.redirect(`${process.env.CLIENT_URL}/login?error=keycloak_unavailable`);
  }
};

// ── Step 2: Handle Keycloak callback ─────────────────────────────────────────
const keycloakCallback = async (req, res, next) => {
  try {
    // req.query contains: { code, state, session_state }
    const { state } = req.query;

    // Retrieve the code_verifier we stored before the redirect
    const pkceData = pkceStore.get(state);

    if (!pkceData) {
      // state not found = possible CSRF attack or expired session
      return res.redirect(
        `${process.env.CLIENT_URL}/login?error=invalid_state`,
      );
    }

    // Delete immediately — one-time use
    pkceStore.delete(state);

    // Exchange the authorization code for tokens
    // This is the server-to-server call to Keycloak
    const tokenSet = await keycloakService.exchangeCodeForTokens(
      req.query, // the callback params (code, state, etc.)
      pkceData.codeVerifier,
      state,
    );

    // Extract user profile from id_token claims
    const profile = keycloakService.getUserFromTokens(tokenSet);

    if (!profile.email) {
      return res.redirect(
        `${process.env.CLIENT_URL}/login?error=no_email_from_keycloak`,
      );
    }

    // ── Upsert user in our database ───────────────────────────────────────────
    let user = await User.findOne({
      where: { oauth_provider: "keycloak", oauth_id: profile.id },
      include: [{ model: Role, as: "roles", through: { attributes: [] } }],
    });

    if (!user) {
      // Check if email exists under a different provider
      user = await User.findOne({ where: { email: profile.email } });

      if (user) {
        // Merge Keycloak identity into existing account
        await user.update({
          oauth_provider: "keycloak",
          oauth_id: profile.id,
          last_login: new Date(),
        });
        await user.reload({
          include: [{ model: Role, as: "roles", through: { attributes: [] } }],
        });
      } else {
        // New user from Keycloak
        user = await User.create({
          email: profile.email,
          first_name: profile.first_name,
          last_name: profile.last_name,
          oauth_provider: "keycloak",
          oauth_id: profile.id,
          avatar_url: profile.avatar_url,
          is_active: true,
          last_login: new Date(),
        });
        const userRole = await Role.findOne({ where: { name: "user" } });
        await user.addRole(userRole);
        await user.reload({
          include: [{ model: Role, as: "roles", through: { attributes: [] } }],
        });
      }
    } else {
      await user.update({ last_login: new Date() });
    }

    // ── Issue our own JWT tokens ───────────────────────────────────────────────
    const accessToken = tokenService.generateAccessToken(user, user.roles);
    const refreshToken = tokenService.generateRefreshToken();
    await tokenService.saveRefreshToken(user.id, refreshToken, req);
    tokenService.setRefreshTokenCookie(res, refreshToken);

    await auditService.logAction("oauth_login", {
      userId: user.id,
      req,
      metadata: { provider: "keycloak", sub: profile.id },
    });

    // Redirect to frontend with access token
    res.redirect(
      `${process.env.CLIENT_URL}/oauth/callback?token=${accessToken}`,
    );
  } catch (err) {
    console.error("Keycloak callback error:", err);
    res.redirect(
      `${process.env.CLIENT_URL}/login?error=keycloak_callback_failed`,
    );
  }
};

module.exports = { keycloakLogin, keycloakCallback };
