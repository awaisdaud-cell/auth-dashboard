import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

const Navbar = () => {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false); // mobile menu

  // ── Logout handler ──────────────────────────────────────────────────────────
  const handleLogout = async () => {
    setLoading(true);
    try {
      await logout(); // calls /auth/logout, clears cookie, clears localStorage
      navigate("/login"); // redirect to login page
    } catch (err) {
      console.error("Logout error:", err);
      navigate("/login"); // redirect anyway — local state is already cleared
    } finally {
      setLoading(false);
    }
  };

  // ── Active link helper ──────────────────────────────────────────────────────
  const isActive = (path) => location.pathname === path;

  // ── Role badge ──────────────────────────────────────────────────────────────
  const getRoleBadge = () => {
    if (hasRole("admin"))
      return { label: "Admin", bg: "#ffecec", color: "#993C1D" };
    if (hasRole("manager"))
      return { label: "Manager", bg: "#fff8ec", color: "#C47A00" };
    return { label: "User", bg: "#ecf9ff", color: "#1a7fbf" };
  };

  const badge = getRoleBadge();

  // ── Get user initials for avatar ────────────────────────────────────────────
  const getInitials = () => {
    if (!user) return "?";
    // user comes from decoded JWT: { userId, email, roles, ... }
    // for full name we'd need to store it in JWT or fetch from /auth/me
    // for now, use email first letter
    return user.email?.[0]?.toUpperCase() || "?";
  };

  if (!user) return null; // don't render navbar for unauthenticated users

  return (
    <>
      <nav style={s.nav}>
        <div style={s.inner}>
          {/* ── Logo ── */}
          <Link to="/dashboard" style={s.logo}>
            <span style={{ fontSize: 22 }}>🔐</span>
            <span style={s.logoText}>AuthDashboard</span>
          </Link>

          {/* ── Desktop nav links ── */}
          <div style={s.links}>
            <Link
              to="/dashboard"
              style={{
                ...s.link,
                ...(isActive("/dashboard") ? s.linkActive : {}),
              }}
            >
              Dashboard
            </Link>

            {/* Reports — admin and manager only */}
            {(hasRole("admin") || hasRole("manager")) && (
              <Link
                to="/reports"
                style={{
                  ...s.link,
                  ...(isActive("/reports") ? s.linkActive : {}),
                }}
              >
                Reports
              </Link>
            )}

            {/* Admin panel — admin only */}
            {hasRole("admin") && (
              <Link
                to="/admin"
                style={{
                  ...s.link,
                  ...(isActive("/admin") ? s.linkActive : {}),
                }}
              >
                Admin Panel
              </Link>
            )}

            <Link
              to={`/profile`}
              style={{
                ...s.link,
                ...(isActive("/profile") ? s.linkActive : {}),
              }}
            >
              My Profile
            </Link>
          </div>

          {/* ── Right side: user info + logout ── */}
          <div style={s.right}>
            {/* Role badge */}
            <span
              style={{ ...s.badge, background: badge.bg, color: badge.color }}
            >
              {badge.label}
            </span>

            {/* User email (truncated) */}
            <span style={s.email} title={user.email}>
              {user.email?.length > 20
                ? user.email.slice(0, 18) + "…"
                : user.email}
            </span>

            {/* Avatar circle */}
            <div style={s.avatar}>{getInitials()}</div>

            {/* Logout button */}
            <button
              onClick={handleLogout}
              disabled={loading}
              style={{ ...s.logoutBtn, opacity: loading ? 0.6 : 1 }}
              title="Sign out"
            >
              {loading ? (
                "…"
              ) : (
                <>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    style={{ marginRight: 6 }}
                  >
                    <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  Logout
                </>
              )}
            </button>

            {/* Mobile hamburger */}
            <button
              style={s.hamburger}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {menuOpen ? "✕" : "☰"}
            </button>
          </div>
        </div>

        {/* ── Mobile dropdown menu ── */}
        {menuOpen && (
          <div style={s.mobileMenu}>
            <Link
              to="/dashboard"
              style={s.mobileLink}
              onClick={() => setMenuOpen(false)}
            >
              Dashboard
            </Link>

            {(hasRole("admin") || hasRole("manager")) && (
              <Link
                to="/reports"
                style={s.mobileLink}
                onClick={() => setMenuOpen(false)}
              >
                Reports
              </Link>
            )}

            {hasRole("admin") && (
              <Link
                to="/admin"
                style={s.mobileLink}
                onClick={() => setMenuOpen(false)}
              >
                Admin Panel
              </Link>
            )}

            <Link
              to="/profile"
              style={s.mobileLink}
              onClick={() => setMenuOpen(false)}
            >
              My Profile
            </Link>

            <button
              onClick={() => {
                setMenuOpen(false);
                handleLogout();
              }}
              style={{ ...s.mobileLink, ...s.mobileLogout }}
            >
              Sign out
            </button>
          </div>
        )}
      </nav>

      {/* Spacer so page content doesn't hide under fixed navbar */}
      <div style={{ height: 60 }} />
    </>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────
const s = {
  nav: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    height: 60,
    background: "#fff",
    borderBottom: "1px solid #eee",
    boxShadow: "0 1px 8px rgba(0,0,0,0.06)",
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  inner: {
    maxWidth: 1100,
    margin: "0 auto",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 24px",
    gap: 16,
  },
  logo: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    textDecoration: "none",
    flexShrink: 0,
  },
  logoText: {
    fontWeight: 700,
    fontSize: 16,
    color: "#111",
  },
  links: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    // hide on small screens — mobile menu takes over
    "@media (max-width: 640px)": { display: "none" },
  },
  link: {
    padding: "6px 12px",
    borderRadius: 6,
    fontSize: 14,
    fontWeight: 500,
    color: "#555",
    textDecoration: "none",
    transition: "background 0.15s, color 0.15s",
  },
  linkActive: {
    background: "#f0f0f0",
    color: "#111",
    fontWeight: 600,
  },
  right: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexShrink: 0,
  },
  badge: {
    fontSize: 11,
    fontWeight: 700,
    padding: "2px 8px",
    borderRadius: 20,
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  email: {
    fontSize: 13,
    color: "#666",
    // hide on very small screens
    display: "none",
    "@media (min-width: 768px)": { display: "block" },
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: "50%",
    background: "#534AB7",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
    fontWeight: 700,
    flexShrink: 0,
  },
  logoutBtn: {
    display: "flex",
    alignItems: "center",
    padding: "6px 14px",
    borderRadius: 6,
    border: "1px solid #ddd",
    background: "#fff",
    color: "#555",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    transition: "background 0.15s, color 0.15s",
  },
  hamburger: {
    display: "none", // shown via media query in real CSS
    background: "none",
    border: "none",
    fontSize: 20,
    cursor: "pointer",
    padding: 4,
    color: "#333",
  },
  mobileMenu: {
    display: "flex",
    flexDirection: "column",
    background: "#fff",
    borderTop: "1px solid #eee",
    padding: "8px 0",
    boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
  },
  mobileLink: {
    padding: "12px 24px",
    fontSize: 15,
    color: "#333",
    textDecoration: "none",
    fontWeight: 500,
    display: "block",
    background: "none",
    border: "none",
    textAlign: "left",
    cursor: "pointer",
    width: "100%",
  },
  mobileLogout: {
    color: "#993C1D",
    fontWeight: 600,
    borderTop: "1px solid #eee",
    marginTop: 4,
  },
};

export default Navbar;
