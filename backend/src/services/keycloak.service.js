const { Issuer, generators } = require("openid-client");
const crypto = require("crypto");

let keycloakClient = null; // cached — only initialized once

// ── Initialize the OIDC client ────────────────────────────────────────────────
// Uses Keycloak's discovery endpoint to auto-configure all endpoints
// No need to hardcode token_endpoint, userinfo_endpoint etc.
const getKeycloakClient = async () => {
  if (keycloakClient) return keycloakClient; // return cached client

  try {
    // Issuer.discover() fetches /.well-known/openid-configuration
    // and builds a configured client from it automatically
    const keycloakIssuer = await Issuer.discover(
      `${process.env.KEYCLOAK_AUTH_URL}/realms/${process.env.KEYCLOAK_REALM}`,
    );

    console.log("Keycloak issuer discovered:", keycloakIssuer.issuer);

    // Create a client instance using our registered app credentials
    keycloakClient = new keycloakIssuer.Client({
      client_id: process.env.KEYCLOAK_CLIENT_ID,
      // No client_secret — we configured a PUBLIC client (PKCE)
      redirect_uris: [
        `${process.env.BACKEND_URL || "http://localhost:5000"}/auth/keycloak/callback`,
      ],
      response_types: ["code"], // Authorization Code flow
      token_endpoint_auth_method: "none", // public client — no secret
    });

    return keycloakClient;
  } catch (err) {
    console.error("Keycloak discovery failed:", err.message);
    throw new Error(
      "Keycloak server is not available. Is it running on port 8080?",
    );
  }
};

// ── Generate PKCE parameters ───────────────────────────────────────────────────
// PKCE = Proof Key for Code Exchange (RFC 7636)
// Protects public clients from authorization code interception attacks
const generatePKCE = () => {
  // code_verifier: a random 64-byte string, base64url encoded
  // This is the SECRET — never sent in the redirect URL
  const codeVerifier = generators.codeVerifier();

  // code_challenge: SHA-256 hash of the verifier, base64url encoded
  // This IS sent in the redirect — useless without the verifier
  const codeChallenge = generators.codeChallenge(codeVerifier);

  // state: random value to prevent CSRF attacks
  const state = generators.state();

  return { codeVerifier, codeChallenge, state };
};

// ── Build the authorization URL ───────────────────────────────────────────────
const getAuthorizationUrl = async (codeChallenge, state) => {
  const client = await getKeycloakClient();

  return client.authorizationUrl({
    scope: "openid email profile",
    // openid  = required for OIDC (gives us id_token)
    // email   = include email in the token claims
    // profile = include name, picture etc.

    code_challenge: codeChallenge,
    code_challenge_method: "S256", // SHA-256
    state,
  });
};

// ── Exchange code for tokens ──────────────────────────────────────────────────
const exchangeCodeForTokens = async (callbackParams, codeVerifier, state) => {
  const client = await getKeycloakClient();
  const redirectUri = `${process.env.BACKEND_URL || "http://localhost:5000"}/auth/keycloak/callback`;

  // This call:
  // 1. Sends code + code_verifier to Keycloak token endpoint
  // 2. Keycloak verifies code_verifier matches the challenge it received
  // 3. Returns access_token, id_token, refresh_token
  const tokenSet = await client.callback(redirectUri, callbackParams, {
    code_verifier: codeVerifier,
    state, // must match what we sent — CSRF check
  });

  return tokenSet;
};

// ── Get user info from id_token ───────────────────────────────────────────────
// id_token is a JWT — we decode it to get user profile
// No extra network call needed — the claims are in the token
const getUserFromTokens = (tokenSet) => {
  // tokenSet.claims() decodes the id_token payload
  const claims = tokenSet.claims();

  // Standard OIDC claims:
  // sub       = subject (Keycloak's user ID)
  // email     = user email
  // given_name, family_name = name parts
  // preferred_username = Keycloak username
  return {
    id: claims.sub, // 'sub' = subject = unique user ID
    email: claims.email,
    first_name: claims.given_name || claims.preferred_username || "User",
    last_name: claims.family_name || "",
    username: claims.preferred_username,
    avatar_url: claims.picture || null,
  };
};

module.exports = {
  getKeycloakClient,
  generatePKCE,
  getAuthorizationUrl,
  exchangeCodeForTokens,
  getUserFromTokens,
};
