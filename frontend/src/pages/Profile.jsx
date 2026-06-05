import { useState, useEffect } from "react";
import { useAuth } from "../hooks/useAuth";

const Profile = () => {
  const { user } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
  });

  // Password change state
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwError, setPwError] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [showPwSection, setShowPwSection] = useState(false);

  // ── Fetch full profile from backend ────────────────────────────────────────
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch(`http://localhost:5000/auth/me`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
          credentials: "include",
        });

        if (!res.ok) throw new Error("Failed to load profile");

        const data = await res.json();
        setProfile(data.user);
        setFormData({
          first_name: data.user.first_name || "",
          last_name: data.user.last_name || "",
        });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  // ── Save profile edits ──────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    setSaveMsg("");
    try {
      const res = await fetch(
        `http://localhost:5000/api/users/${user.userId}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
          body: JSON.stringify(formData),
        },
      );

      if (!res.ok) throw new Error("Update failed");

      const data = await res.json();
      setProfile(data.user);
      setEditMode(false);
      setSaveMsg("Profile updated successfully");
      setTimeout(() => setSaveMsg(""), 3000);
    } catch (err) {
      setSaveMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Change password ─────────────────────────────────────────────────────────
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwError("");
    setPwMsg("");

    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError("New passwords do not match");
      return;
    }
    if (pwForm.newPassword.length < 8) {
      setPwError("New password must be at least 8 characters");
      return;
    }

    setPwLoading(true);
    try {
      const res = await fetch(
        `http://localhost:5000/api/users/${user.userId}/password`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
          body: JSON.stringify({
            currentPassword: pwForm.currentPassword,
            newPassword: pwForm.newPassword,
          }),
        },
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Password change failed");

      setPwMsg("Password changed successfully");
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setTimeout(() => setPwMsg(""), 3000);
    } catch (err) {
      setPwError(err.message);
    } finally {
      setPwLoading(false);
    }
  };

  // ── Helpers ─────────────────────────────────────────────────────────────────
  const getRoleBadgeStyle = (role) => {
    const map = {
      admin: { background: "#ffecec", color: "#993C1D" },
      manager: { background: "#fff8ec", color: "#C47A00" },
      user: { background: "#ecf9ff", color: "#1a7fbf" },
    };
    return map[role] || map.user;
  };

  if (loading) return <div style={s.centered}>Loading profile…</div>;
  if (error) return <div style={s.centered}>Error: {error}</div>;
  if (!profile) return null;

  const isOAuthUser = profile.oauth_provider !== "local";

  return (
    <div style={s.page}>
      <div style={s.container}>
        {/* ── Header card ── */}
        <div style={s.headerCard}>
          <div style={s.avatarLarge}>
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="avatar"
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  objectFit: "cover",
                }}
              />
            ) : (
              (
                profile.first_name?.[0] ||
                profile.email?.[0] ||
                "?"
              ).toUpperCase()
            )}
          </div>

          <div style={s.headerInfo}>
            <h1 style={s.name}>
              {profile.first_name} {profile.last_name}
            </h1>
            <p style={s.emailText}>{profile.email}</p>

            {/* Roles */}
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                marginTop: 8,
              }}
            >
              {profile.roles?.map((role) => (
                <span
                  key={role.name}
                  style={{ ...s.badge, ...getRoleBadgeStyle(role.name) }}
                >
                  {role.name}
                </span>
              ))}
            </div>

            {/* OAuth provider badge */}
            {isOAuthUser && (
              <span
                style={{
                  ...s.badge,
                  background: "#f0f0f0",
                  color: "#666",
                  marginTop: 8,
                }}
              >
                Signed in via {profile.oauth_provider}
              </span>
            )}
          </div>

          {/* Edit toggle */}
          <button
            onClick={() => {
              setEditMode((v) => !v);
              setSaveMsg("");
            }}
            style={{ ...s.btn, ...(editMode ? s.btnSecondary : s.btnPrimary) }}
          >
            {editMode ? "Cancel" : "✏ Edit Profile"}
          </button>
        </div>

        {/* Success message */}
        {saveMsg && <div style={s.successBanner}>{saveMsg}</div>}

        <div style={s.grid}>
          {/* ── Profile details card ── */}
          <div style={s.card}>
            <h2 style={s.cardTitle}>Profile Information</h2>

            {editMode ? (
              <div style={s.form}>
                <div style={s.field}>
                  <label style={s.label}>First name</label>
                  <input
                    style={s.input}
                    value={formData.first_name}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, first_name: e.target.value }))
                    }
                  />
                </div>
                <div style={s.field}>
                  <label style={s.label}>Last name</label>
                  <input
                    style={s.input}
                    value={formData.last_name}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, last_name: e.target.value }))
                    }
                  />
                </div>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  style={{
                    ...s.btn,
                    ...s.btnPrimary,
                    opacity: saving ? 0.7 : 1,
                  }}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            ) : (
              <div style={s.infoGrid}>
                {[
                  { label: "First name", value: profile.first_name || "—" },
                  { label: "Last name", value: profile.last_name || "—" },
                  { label: "Email", value: profile.email },
                  {
                    label: "Auth method",
                    value: profile.oauth_provider || "local",
                  },
                  {
                    label: "Account status",
                    value: profile.is_active ? "● Active" : "○ Inactive",
                  },
                  {
                    label: "Member since",
                    value: new Date(profile.created_at).toLocaleDateString(
                      "en-US",
                      {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      },
                    ),
                  },
                  {
                    label: "Last login",
                    value: profile.last_login
                      ? new Date(profile.last_login).toLocaleString()
                      : "Never",
                  },
                ].map(({ label, value }) => (
                  <div key={label} style={s.infoRow}>
                    <span style={s.infoLabel}>{label}</span>
                    <span
                      style={{
                        ...s.infoValue,
                        color:
                          value === "● Active"
                            ? "#1D9E75"
                            : value === "○ Inactive"
                              ? "#993C1D"
                              : undefined,
                      }}
                    >
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Right column ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* ── Change password card — local users only ── */}
            {!isOAuthUser && (
              <div style={s.card}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <h2 style={s.cardTitle}>Change Password</h2>
                  <button
                    onClick={() => setShowPwSection((v) => !v)}
                    style={{
                      ...s.btn,
                      ...s.btnSecondary,
                      padding: "4px 12px",
                      fontSize: 12,
                    }}
                  >
                    {showPwSection ? "Hide" : "Change"}
                  </button>
                </div>

                {showPwSection && (
                  <form
                    onSubmit={handlePasswordChange}
                    style={{ ...s.form, marginTop: 16 }}
                  >
                    {pwError && <div style={s.errorBanner}>{pwError}</div>}
                    {pwMsg && <div style={s.successBanner}>{pwMsg}</div>}

                    {[
                      {
                        id: "currentPassword",
                        label: "Current password",
                        key: "currentPassword",
                      },
                      {
                        id: "newPassword",
                        label: "New password",
                        key: "newPassword",
                      },
                      {
                        id: "confirmPassword",
                        label: "Confirm new password",
                        key: "confirmPassword",
                      },
                    ].map(({ id, label, key }) => (
                      <div key={id} style={s.field}>
                        <label style={s.label}>{label}</label>
                        <input
                          type="password"
                          style={s.input}
                          value={pwForm[key]}
                          onChange={(e) =>
                            setPwForm((p) => ({ ...p, [key]: e.target.value }))
                          }
                          required
                        />
                      </div>
                    ))}

                    <button
                      type="submit"
                      disabled={pwLoading}
                      style={{
                        ...s.btn,
                        ...s.btnPrimary,
                        opacity: pwLoading ? 0.7 : 1,
                      }}
                    >
                      {pwLoading ? "Updating…" : "Update password"}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* ── Login history card ── */}
            <LoginHistory userId={user.userId} />
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Login History sub-component ───────────────────────────────────────────────
const LoginHistory = ({ userId }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch_ = async () => {
      try {
        const res = await fetch(
          `http://localhost:5000/api/users/${userId}/login-history`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
            },
            credentials: "include",
          },
        );
        if (!res.ok) throw new Error();
        const data = await res.json();
        setHistory(data.loginHistory || []);
      } catch {
        // fail silently — not critical
      } finally {
        setLoading(false);
      }
    };
    fetch_();
  }, [userId]);

  const actionColor = {
    login_success: "#1D9E75",
    login_failed: "#993C1D",
    logout: "#888",
    oauth_login: "#534AB7",
  };

  return (
    <div style={s.card}>
      <h2 style={s.cardTitle}>Recent Login Activity</h2>
      {loading && <p style={{ color: "#999", fontSize: 13 }}>Loading…</p>}
      {!loading && history.length === 0 && (
        <p style={{ color: "#999", fontSize: 13 }}>No login history yet.</p>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {history.map((log, i) => (
          <div key={i} style={s.historyRow}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: actionColor[log.action] || "#333",
                }}
              >
                {log.action.replace(/_/g, " ")}
              </span>
              <span style={{ fontSize: 11, color: "#aaa" }}>
                {new Date(log.created_at).toLocaleString()}
              </span>
            </div>
            <div style={{ fontSize: 12, color: "#888", marginTop: 2 }}>
              IP: {log.ip_address || "—"} &nbsp;|&nbsp;
              {log.user_agent?.split(" ").slice(0, 3).join(" ") || "—"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────
const s = {
  page: { background: "#f7f8fa", minHeight: "100vh", padding: "24px 16px" },
  centered: { textAlign: "center", padding: 60, color: "#666" },
  container: { maxWidth: 900, margin: "0 auto" },
  headerCard: {
    background: "#fff",
    borderRadius: 12,
    padding: "24px 28px",
    boxShadow: "0 1px 6px rgba(0,0,0,0.08)",
    display: "flex",
    alignItems: "center",
    gap: 20,
    flexWrap: "wrap",
    marginBottom: 20,
  },
  avatarLarge: {
    width: 72,
    height: 72,
    borderRadius: "50%",
    background: "#534AB7",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 28,
    fontWeight: 700,
    flexShrink: 0,
    overflow: "hidden",
  },
  headerInfo: { flex: 1, minWidth: 180 },
  name: { margin: "0 0 4px", fontSize: 22, fontWeight: 700, color: "#111" },
  emailText: { margin: 0, fontSize: 14, color: "#666" },
  badge: {
    display: "inline-block",
    fontSize: 11,
    fontWeight: 700,
    padding: "2px 10px",
    borderRadius: 20,
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 20,
  },
  card: {
    background: "#fff",
    borderRadius: 12,
    padding: "24px",
    boxShadow: "0 1px 6px rgba(0,0,0,0.08)",
  },
  cardTitle: {
    margin: "0 0 18px",
    fontSize: 16,
    fontWeight: 700,
    color: "#111",
  },
  form: { display: "flex", flexDirection: "column", gap: 14 },
  field: { display: "flex", flexDirection: "column", gap: 4 },
  label: { fontSize: 12, fontWeight: 600, color: "#555" },
  input: {
    padding: "9px 12px",
    border: "1px solid #ddd",
    borderRadius: 7,
    fontSize: 13,
    outline: "none",
    boxSizing: "border-box",
    width: "100%",
  },
  infoGrid: { display: "flex", flexDirection: "column", gap: 12 },
  infoRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 12,
    borderBottom: "1px solid #f0f0f0",
  },
  infoLabel: { fontSize: 13, color: "#888", minWidth: 120 },
  infoValue: {
    fontSize: 13,
    color: "#111",
    fontWeight: 500,
    textAlign: "right",
  },
  historyRow: {
    padding: "10px 12px",
    background: "#f9f9f9",
    borderRadius: 6,
    borderLeft: "3px solid #eee",
  },
  btn: {
    padding: "8px 18px",
    borderRadius: 7,
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    border: "none",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  btnPrimary: { background: "#111", color: "#fff" },
  btnSecondary: {
    background: "#f0f0f0",
    color: "#333",
    border: "1px solid #ddd",
  },
  successBanner: {
    background: "#edfaf4",
    border: "1px solid #b7f0d4",
    borderRadius: 7,
    color: "#1D9E75",
    padding: "10px 14px",
    fontSize: 13,
  },
  errorBanner: {
    background: "#ffecec",
    border: "1px solid #f5c6c6",
    borderRadius: 7,
    color: "#993C1D",
    padding: "10px 14px",
    fontSize: 13,
  },
};

export default Profile;
