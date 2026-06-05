import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import styles from "../styles/authstyles";
// ... inside the component:
const s = styles;

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  // ── Client-side validation ──────────────────────────────────────────────────
  const validate = () => {
    const errs = {};
    if (!formData.email) errs.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(formData.email))
      errs.email = "Enter a valid email";
    if (!formData.password) errs.password = "Password is required";
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear field error as user types
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  // ── Email/password submit ───────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError("");

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("http://localhost:5000/auth/login", {
        method: "POST",
        credentials: "include", // receive the HTTP-only refresh token cookie
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        setApiError(data.error || "Login failed");
        return;
      }

      // Store access token and update auth context
      login(data.accessToken);
      navigate("/dashboard");
    } catch (err) {
      setApiError("Network error. Is the server running?");
    } finally {
      setLoading(false);
    }
  };

  // ── OAuth handlers ──────────────────────────────────────────────────────────
  const handleGoogle = () => {
    window.location.href = "http://localhost:5000/auth/google";
  };
  const handleGithub = () => {
    window.location.href = "http://localhost:5000/auth/github";
  };
  const handleKeycloak = () => {
    window.location.href = "http://localhost:5000/auth/keycloak";
  };

  // ── Styles (inline to stay self-contained) ──────────────────────────────────
  const s = styles;

  return (
    <div style={s.page}>
      <div style={s.card}>
        {/* Header */}
        <div style={s.header}>
          <div style={s.logo}>🔐</div>
          <h1 style={s.title}>Welcome back</h1>
          <p style={s.subtitle}>Sign in to your account</p>
        </div>

        {/* API error banner */}
        {apiError && (
          <div style={s.errorBanner}>
            <span>⚠ {apiError}</span>
          </div>
        )}

        {/* Login form */}
        <form onSubmit={handleSubmit} noValidate style={s.form}>
          {/* Email */}
          <div style={s.field}>
            <label style={s.label} htmlFor="email">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              style={{ ...s.input, ...(errors.email ? s.inputError : {}) }}
            />
            {errors.email && <span style={s.fieldError}>{errors.email}</span>}
          </div>

          {/* Password */}
          <div style={s.field}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <label style={s.label} htmlFor="password">
                Password
              </label>
            </div>
            <div style={{ position: "relative" }}>
              <input
                id="password"
                name="password"
                type={showPass ? "text" : "password"}
                autoComplete="current-password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                style={{
                  ...s.input,
                  ...(errors.password ? s.inputError : {}),
                  paddingRight: 44,
                }}
              />
              {/* Show / hide toggle */}
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                style={s.eyeBtn}
                aria-label={showPass ? "Hide password" : "Show password"}
              >
                {showPass ? "🙈" : "👁"}
              </button>
            </div>
            {errors.password && (
              <span style={s.fieldError}>{errors.password}</span>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            style={{ ...s.btn, ...s.btnPrimary, opacity: loading ? 0.7 : 1 }}
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        {/* Divider */}
        <div style={s.divider}>
          <hr style={s.dividerLine} />
          <span style={s.dividerText}>or continue with</span>
          <hr style={s.dividerLine} />
        </div>

        {/* OAuth buttons */}
        <div style={s.oauthGrid}>
          <button onClick={handleGoogle} style={{ ...s.btn, ...s.btnOauth }}>
            <svg
              width="18"
              height="18"
              viewBox="0 0 48 48"
              style={{ marginRight: 8 }}
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            Google
          </button>

          <button onClick={handleGithub} style={{ ...s.btn, ...s.btnOauth }}>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="currentColor"
              style={{ marginRight: 8 }}
            >
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            GitHub
          </button>

          <button
            onClick={handleKeycloak}
            style={{ ...s.btn, ...s.btnOauth, gridColumn: "span 2" }}
          >
            <span style={{ marginRight: 8 }}>🔑</span>
            Login with Keycloak (Local SSO)
          </button>
        </div>

        {/* Footer */}
        <p style={s.footer}>
          Don't have an account?{" "}
          <Link to="/signup" style={s.link}>
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
