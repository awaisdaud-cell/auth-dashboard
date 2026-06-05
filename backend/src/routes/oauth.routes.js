const router = require("express").Router();
const oauthController = require("../controllers/oauth.controller");
const keycloakController = require("../controllers/keycloak.controller");

// Google
router.get("/google", oauthController.googleLogin);
router.get("/google/callback", oauthController.googleCallback);

// GitHub
router.get("/github", oauthController.githubLogin);
router.get("/github/callback", oauthController.githubCallback);

// Keycloak
router.get("/keycloak", keycloakController.keycloakLogin);
router.get("/keycloak/callback", keycloakController.keycloakCallback);

module.exports = router;

module.exports = router;
