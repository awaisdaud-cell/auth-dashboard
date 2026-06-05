// frontend/src/styles/authStyles.js
// Shared between Login.jsx and Signup.jsx

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "linear-gradient(135deg, #f0f4ff 0%, #fafafa 100%)",
    padding: "24px 16px",
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  card: {
    background: "#fff",
    borderRadius: 16,
    boxShadow: "0 4px 24px rgba(0,0,0,0.10)",
    padding: "40px 36px",
    width: "100%",
    maxWidth: 440,
  },
  header: {
    textAlign: "center",
    marginBottom: 28,
  },
  logo: {
    fontSize: 40,
    marginBottom: 12,
  },
  title: {
    margin: "0 0 6px",
    fontSize: 24,
    fontWeight: 700,
    color: "#111",
  },
  subtitle: {
    margin: 0,
    fontSize: 14,
    color: "#666",
  },
  errorBanner: {
    background: "#ffecec",
    border: "1px solid #f5c6c6",
    borderRadius: 8,
    color: "#993C1D",
    padding: "10px 14px",
    fontSize: 13,
    marginBottom: 16,
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: 600,
    color: "#333",
  },
  input: {
    padding: "10px 14px",
    border: "1px solid #ddd",
    borderRadius: 8,
    fontSize: 14,
    outline: "none",
    transition: "border 0.2s",
    width: "100%",
    boxSizing: "border-box",
  },
  inputError: {
    border: "1px solid #993C1D",
  },
  fieldError: {
    fontSize: 12,
    color: "#993C1D",
  },
  eyeBtn: {
    position: "absolute",
    right: 10,
    top: "50%",
    transform: "translateY(-50%)",
    background: "none",
    border: "none",
    cursor: "pointer",
    fontSize: 16,
    padding: 0,
  },
  btn: {
    width: "100%",
    padding: "11px 16px",
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    border: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "opacity 0.2s, background 0.2s",
  },
  btnPrimary: {
    background: "#111",
    color: "#fff",
  },
  btnOauth: {
    background: "#f5f5f5",
    color: "#333",
    border: "1px solid #ddd",
  },
  divider: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    margin: "20px 0",
  },
  dividerLine: {
    flex: 1,
    border: "none",
    borderTop: "1px solid #eee",
    margin: 0,
  },
  dividerText: {
    fontSize: 12,
    color: "#aaa",
    whiteSpace: "nowrap",
  },
  oauthGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
  },
  footer: {
    textAlign: "center",
    fontSize: 13,
    color: "#666",
    marginTop: 20,
    marginBottom: 0,
  },
  link: {
    color: "#534AB7",
    fontWeight: 600,
    textDecoration: "none",
  },
};

export default styles;
