import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import styles from "../styles/authstyles";
// ... inside the component:
const s = styles;

// Password strength checker — purely frontend feedback
const getPasswordStrength = (password) => {
  if (!password) return { score: 0, label: "", color: "#ddd" };
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[!@#$%^&*]/.test(password)) score++;
  if (password.length >= 12) score++;

  const map = {
    0: { label: "", color: "#ddd" },
    1: { label: "Weak", color: "#993C1D" },
    2: { label: "Fair", color: "#C47A00" },
    3: { label: "Good", color: "#1a7fbf" },
    4: { label: "Strong", color: "#1D9E75" },
    5: { label: "Very strong", color: "#0d7a5f" },
  };
  return map[score];
};

const Signup = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const strength = getPasswordStrength(formData.password);

  // ── Validation ──────────────────────────────────────────────────────────────
  const validate = () => {
    const errs = {};

    if (!formData.first_name.trim()) errs.first_name = "First name is required";

    if (!formData.last_name.trim()) errs.last_name = "Last name is required";

    if (!formData.email) errs.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(formData.email))
      errs.email = "Enter a valid email";

    if (!formData.password) errs.password = "Password is required";
    else if (formData.password.length < 8)
      errs.password = "At least 8 characters";
    else if (!/[A-Z]/.test(formData.password))
      errs.password = "Must contain an uppercase letter";
    else if (!/[0-9]/.test(formData.password))
      errs.password = "Must contain a number";
    else if (!/[!@#$%^&*]/.test(formData.password))
      errs.password = "Must contain a special character (!@#$%^&*)";

    if (!formData.confirm) errs.confirm = "Please confirm your password";
    else if (formData.confirm !== formData.password)
      errs.confirm = "Passwords do not match";

    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  // ── Submit ──────────────────────────────────────────────────────────────────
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
      // Step 1: Create the account
      const res = await fetch("http://localhost:5000/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: formData.first_name.trim(),
          last_name: formData.last_name.trim(),
          email: formData.email,
          password: formData.password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Show field-level errors if backend sends them
        if (data.errors) {
          const backendErrors = {};
          data.errors.forEach((e) => {
            backendErrors[e.field] = e.message;
          });
          setErrors(backendErrors);
        } else {
          setApiError(data.error || "Signup failed");
        }
        return;
      }

      // Step 2: Auto-login after successful signup
      const loginRes = await fetch("http://localhost:5000/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.email,
          password: formData.password,
        }),
      });

      const loginData = await loginRes.json();

      if (loginRes.ok) {
        login(loginData.accessToken);
        navigate("/dashboard");
      } else {
        // Signup worked but auto-login failed — send to login page
        navigate("/login?message=account_created");
      }
    } catch (err) {
      setApiError("Network error. Is the server running?");
    } finally {
      setLoading(false);
    }
  };

  const s = styles; // shared styles defined below

  return (
    <div style={s.page}>
      <div style={{ ...s.card, maxWidth: 480 }}>
        {/* Header */}
        <div style={s.header}>
          <div style={s.logo}>✨</div>
          <h1 style={s.title}>Create your account</h1>
          <p style={s.subtitle}>Get started — it's free</p>
        </div>

        {apiError && <div style={s.errorBanner}>⚠ {apiError}</div>}

        <form onSubmit={handleSubmit} noValidate style={s.form}>
          {/* Name row */}
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <div style={s.field}>
              <label style={s.label} htmlFor="first_name">
                First name
              </label>
              <input
                id="first_name"
                name="first_name"
                type="text"
                autoComplete="given-name"
                value={formData.first_name}
                onChange={handleChange}
                placeholder="John"
                style={{
                  ...s.input,
                  ...(errors.first_name ? s.inputError : {}),
                }}
              />
              {errors.first_name && (
                <span style={s.fieldError}>{errors.first_name}</span>
              )}
            </div>
            <div style={s.field}>
              <label style={s.label} htmlFor="last_name">
                Last name
              </label>
              <input
                id="last_name"
                name="last_name"
                type="text"
                autoComplete="family-name"
                value={formData.last_name}
                onChange={handleChange}
                placeholder="Doe"
                style={{
                  ...s.input,
                  ...(errors.last_name ? s.inputError : {}),
                }}
              />
              {errors.last_name && (
                <span style={s.fieldError}>{errors.last_name}</span>
              )}
            </div>
          </div>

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

          {/* Password + strength meter */}
          <div style={s.field}>
            <label style={s.label} htmlFor="password">
              Password
            </label>
            <div style={{ position: "relative" }}>
              <input
                id="password"
                name="password"
                type={showPass ? "text" : "password"}
                autoComplete="new-password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Min 8 chars, uppercase, number, symbol"
                style={{
                  ...s.input,
                  ...(errors.password ? s.inputError : {}),
                  paddingRight: 44,
                }}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                style={s.eyeBtn}
                aria-label="Toggle password"
              >
                {showPass ? "🙈" : "👁"}
              </button>
            </div>

            {/* Strength bar — shows as user types */}
            {formData.password && (
              <div style={{ marginTop: 6 }}>
                <div style={{ height: 4, background: "#eee", borderRadius: 2 }}>
                  <div
                    style={{
                      height: "100%",
                      borderRadius: 2,
                      width: `${
                        (Object.values({
                          len: formData.password.length >= 8,
                          upper: /[A-Z]/.test(formData.password),
                          num: /[0-9]/.test(formData.password),
                          sym: /[!@#$%^&*]/.test(formData.password),
                        }).filter(Boolean).length /
                          4) *
                        100
                      }%`,
                      background: strength.color,
                      transition: "width 0.3s, background 0.3s",
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginTop: 4,
                    fontSize: 11,
                  }}
                >
                  <span>
                    {["8+ chars", "Uppercase", "Number", "Symbol"].map(
                      (r, i) => {
                        const checks = [
                          formData.password.length >= 8,
                          /[A-Z]/.test(formData.password),
                          /[0-9]/.test(formData.password),
                          /[!@#$%^&*]/.test(formData.password),
                        ];
                        return (
                          <span
                            key={r}
                            style={{
                              marginRight: 8,
                              color: checks[i] ? "#1D9E75" : "#aaa",
                            }}
                          >
                            {checks[i] ? "✓" : "○"} {r}
                          </span>
                        );
                      },
                    )}
                  </span>
                  <span style={{ color: strength.color, fontWeight: 600 }}>
                    {strength.label}
                  </span>
                </div>
              </div>
            )}
            {errors.password && (
              <span style={s.fieldError}>{errors.password}</span>
            )}
          </div>

          {/* Confirm password */}
          <div style={s.field}>
            <label style={s.label} htmlFor="confirm">
              Confirm password
            </label>
            <input
              id="confirm"
              name="confirm"
              type={showPass ? "text" : "password"}
              autoComplete="new-password"
              value={formData.confirm}
              onChange={handleChange}
              placeholder="Re-enter your password"
              style={{ ...s.input, ...(errors.confirm ? s.inputError : {}) }}
            />
            {/* Live match indicator */}
            {formData.confirm && (
              <span
                style={{
                  fontSize: 11,
                  marginTop: 4,
                  display: "block",
                  color:
                    formData.confirm === formData.password
                      ? "#1D9E75"
                      : "#993C1D",
                }}
              >
                {formData.confirm === formData.password
                  ? "✓ Passwords match"
                  : "✗ Passwords do not match"}
              </span>
            )}
            {errors.confirm && (
              <span style={s.fieldError}>{errors.confirm}</span>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{ ...s.btn, ...s.btnPrimary, opacity: loading ? 0.7 : 1 }}
          >
            {loading ? "Creating account…" : "Create account"}
          </button>
        </form>

        {/* Divider */}
        <div style={s.divider}>
          <hr style={s.dividerLine} />
          <span style={s.dividerText}>or sign up with</span>
          <hr style={s.dividerLine} />
        </div>

        {/* OAuth — same as login, they auto-create accounts */}
        <div style={s.oauthGrid}>
          <button
            onClick={() => {
              window.location.href = "http://localhost:5000/auth/google";
            }}
            style={{ ...s.btn, ...s.btnOauth }}
          >
            <svg
              width="16"
              height="16"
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
          <button
            onClick={() => {
              window.location.href = "http://localhost:5000/auth/github";
            }}
            style={{ ...s.btn, ...s.btnOauth }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="currentColor"
              style={{ marginRight: 8 }}
            >
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            GitHub
          </button>
        </div>

        <p style={s.footer}>
          Already have an account?{" "}
          <Link to="/login" style={s.link}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
