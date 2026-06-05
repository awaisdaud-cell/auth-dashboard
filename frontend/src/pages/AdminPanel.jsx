import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../hooks/useAuth";

// ── Reusable API caller ───────────────────────────────────────────────────────
const adminFetch = async (path, options = {}) => {
  const res = await fetch(`http://localhost:5000/api/admin${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
      ...options.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Request failed");
  }
  return res.json();
};

// ── User Table Row ────────────────────────────────────────────────────────────
const UserRow = ({
  user,
  onRoleChange,
  onStatusChange,
  onDelete,
  currentUserId,
}) => {
  const isSelf = user.id === currentUserId;

  return (
    <tr style={{ opacity: user.is_active ? 1 : 0.5 }}>
      <td>{user.email}</td>
      <td>
        {user.first_name} {user.last_name}
      </td>
      <td>
        <span
          style={{
            background:
              {
                admin: "#ffecec",
                manager: "#fff8ec",
                user: "#ecf9ff",
              }[user.roles?.[0]?.name] || "#f0f0f0",
            padding: "2px 8px",
            borderRadius: 4,
            fontSize: 12,
          }}
        >
          {user.roles?.map((r) => r.name).join(", ") || "none"}
        </span>
      </td>
      <td>
        <span style={{ color: user.is_active ? "#1D9E75" : "#993C1D" }}>
          {user.is_active ? "● Active" : "○ Inactive"}
        </span>
      </td>
      <td>{user.oauth_provider}</td>
      <td>{new Date(user.created_at).toLocaleDateString()}</td>
      <td style={{ display: "flex", gap: 6 }}>
        {/* Role selector */}
        <select
          defaultValue={user.roles?.[0]?.name || "user"}
          disabled={isSelf}
          onChange={(e) => onRoleChange(user.id, e.target.value)}
          style={{ fontSize: 12, padding: "2px 4px" }}
        >
          <option value="user">user</option>
          <option value="manager">manager</option>
          <option value="admin">admin</option>
        </select>

        {/* Activate / Deactivate */}
        <button
          onClick={() => onStatusChange(user.id, !user.is_active)}
          disabled={isSelf}
          style={{
            fontSize: 11,
            padding: "2px 8px",
            background: user.is_active ? "#ffecec" : "#ecf9ff",
            border: "1px solid currentColor",
            borderRadius: 4,
            cursor: isSelf ? "not-allowed" : "pointer",
          }}
        >
          {user.is_active ? "Deactivate" : "Activate"}
        </button>

        {/* Delete */}
        <button
          onClick={() => {
            if (window.confirm(`Permanently delete ${user.email}?`)) {
              onDelete(user.id);
            }
          }}
          disabled={isSelf}
          style={{
            fontSize: 11,
            padding: "2px 8px",
            background: "#ffecec",
            border: "1px solid #993C1D",
            borderRadius: 4,
            color: "#993C1D",
            cursor: isSelf ? "not-allowed" : "pointer",
          }}
        >
          Delete
        </button>
      </td>
    </tr>
  );
};

// ── Audit Log Table ───────────────────────────────────────────────────────────
const AuditLogTable = () => {
  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState({ action: "", status: "" });
  const [loading, setLoading] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page,
        limit: 20,
        ...(filter.action && { action: filter.action }),
        ...(filter.status && { status: filter.status }),
      });
      const data = await adminFetch(`/logs?${params}`);
      setLogs(data.logs);
      setTotal(data.pagination.total);
    } catch (err) {
      console.error("Failed to fetch logs:", err);
    } finally {
      setLoading(false);
    }
  }, [page, filter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const ACTION_COLORS = {
    login_success: "#1D9E75",
    login_failed: "#993C1D",
    logout: "#666",
    signup: "#534AB7",
    oauth_login: "#1D9E75",
    role_assigned: "#C47A00",
    account_deactivated: "#993C1D",
    token_refresh: "#888",
  };

  return (
    <div>
      {/* Filters */}
      <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
        <select
          value={filter.action}
          onChange={(e) => {
            setFilter((f) => ({ ...f, action: e.target.value }));
            setPage(1);
          }}
        >
          <option value="">All actions</option>
          <option value="login_success">login_success</option>
          <option value="login_failed">login_failed</option>
          <option value="logout">logout</option>
          <option value="signup">signup</option>
          <option value="oauth_login">oauth_login</option>
          <option value="role_assigned">role_assigned</option>
          <option value="account_deactivated">account_deactivated</option>
        </select>

        <select
          value={filter.status}
          onChange={(e) => {
            setFilter((f) => ({ ...f, status: e.target.value }));
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="success">success</option>
          <option value="failure">failure</option>
          <option value="error">error</option>
        </select>

        <button onClick={fetchLogs}>Refresh</button>
      </div>

      {loading && <p>Loading logs...</p>}

      <table
        style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
      >
        <thead>
          <tr style={{ background: "#f5f5f5" }}>
            <th style={th}>Timestamp</th>
            <th style={th}>User</th>
            <th style={th}>Action</th>
            <th style={th}>IP</th>
            <th style={th}>Status</th>
            <th style={th}>Details</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id} style={{ borderBottom: "1px solid #eee" }}>
              <td style={td}>{new Date(log.created_at).toLocaleString()}</td>
              <td style={td}>{log.user?.email || "—"}</td>
              <td style={td}>
                <span
                  style={{
                    color: ACTION_COLORS[log.action] || "#333",
                    fontWeight: 600,
                    fontSize: 12,
                  }}
                >
                  {log.action}
                </span>
              </td>
              <td style={td}>{log.ip_address || "—"}</td>
              <td style={td}>
                <span
                  style={{
                    color: log.status === "success" ? "#1D9E75" : "#993C1D",
                    fontWeight: 600,
                  }}
                >
                  {log.status}
                </span>
              </td>
              <td style={td}>
                {log.metadata && Object.keys(log.metadata).length > 0 ? (
                  <details>
                    <summary style={{ cursor: "pointer", fontSize: 11 }}>
                      view
                    </summary>
                    <pre
                      style={{
                        fontSize: 10,
                        background: "#f9f9f9",
                        padding: 4,
                      }}
                    >
                      {JSON.stringify(log.metadata, null, 2)}
                    </pre>
                  </details>
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Pagination */}
      <div
        style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}
      >
        <button
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page === 1}
        >
          ← Prev
        </button>
        <span>
          Page {page} of {Math.ceil(total / 20)} ({total} total)
        </span>
        <button
          onClick={() => setPage((p) => p + 1)}
          disabled={page >= Math.ceil(total / 20)}
        >
          Next →
        </button>
      </div>
    </div>
  );
};

const th = {
  padding: "8px 12px",
  textAlign: "left",
  fontWeight: 600,
  fontSize: 13,
};
const td = { padding: "8px 12px" };

// ── Main Admin Panel ──────────────────────────────────────────────────────────
const AdminPanel = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("users");
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({});

  // Fetch users
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page,
        limit: 10,
        ...(search && { search }),
        ...(roleFilter && { role: roleFilter }),
        ...(statusFilter && { status: statusFilter }),
      });
      const data = await adminFetch(`/users?${params}`);
      setUsers(data.users);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const data = await adminFetch("/logs/stats");
      setStats(data);
    } catch (err) {
      console.error("Stats fetch failed:", err);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    fetchStats();
  }, [fetchUsers, fetchStats]);

  const handleRoleChange = async (userId, newRole) => {
    try {
      await adminFetch(`/users/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: newRole }),
      });
      fetchUsers();
    } catch (err) {
      alert(`Role change failed: ${err.message}`);
    }
  };

  const handleStatusChange = async (userId, isActive) => {
    try {
      await adminFetch(`/users/${userId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: isActive }),
      });
      fetchUsers();
    } catch (err) {
      alert(`Status change failed: ${err.message}`);
    }
  };

  const handleDelete = async (userId) => {
    try {
      await adminFetch(`/users/${userId}`, { method: "DELETE" });
      fetchUsers();
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
      <h1>Admin Panel</h1>

      {/* Stats bar */}
      {stats && (
        <div style={{ display: "flex", gap: 16, marginBottom: 24 }}>
          {[
            { label: "Logins today", value: stats.loginsToday },
            {
              label: "Failed logins (24h)",
              value: stats.failedLoginsToday,
              alert: stats.suspiciousActivity,
            },
            { label: "New users this week", value: stats.newUsersThisWeek },
            { label: "Total audit log entries", value: stats.totalLogs },
          ].map((s) => (
            <div
              key={s.label}
              style={{
                flex: 1,
                padding: 16,
                borderRadius: 8,
                background: s.alert ? "#ffecec" : "#f5f5f5",
                border: `1px solid ${s.alert ? "#993C1D" : "#ddd"}`,
              }}
            >
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color: s.alert ? "#993C1D" : "#111",
                }}
              >
                {s.value}
              </div>
              <div style={{ fontSize: 12, color: "#666" }}>{s.label}</div>
              {s.alert && (
                <div style={{ fontSize: 11, color: "#993C1D" }}>
                  ⚠ Suspicious activity detected
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20 }}>
        {["users", "logs"].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: "8px 20px",
              borderRadius: 6,
              border: "none",
              cursor: "pointer",
              background: activeTab === tab ? "#111" : "#eee",
              color: activeTab === tab ? "#fff" : "#333",
              fontWeight: activeTab === tab ? 600 : 400,
            }}
          >
            {tab === "users" ? "👥 Users" : "📋 Audit Logs"}
          </button>
        ))}
      </div>

      {/* ── Users Tab ── */}
      {activeTab === "users" && (
        <div>
          {/* Search & Filters */}
          <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
            <input
              placeholder="Search email or name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: 6,
                border: "1px solid #ddd",
              }}
            />
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All roles</option>
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="user">User</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {error && (
            <div style={{ color: "#993C1D", marginBottom: 12 }}>
              Error: {error}
            </div>
          )}
          {loading && <div>Loading...</div>}

          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
          >
            <thead>
              <tr style={{ background: "#f5f5f5" }}>
                {[
                  "Email",
                  "Name",
                  "Role",
                  "Status",
                  "Provider",
                  "Joined",
                  "Actions",
                ].map((h) => (
                  <th key={h} style={th}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <UserRow
                  key={u.id}
                  user={u}
                  currentUserId={user?.userId}
                  onRoleChange={handleRoleChange}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDelete}
                />
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          <div
            style={{
              display: "flex",
              gap: 8,
              marginTop: 12,
              alignItems: "center",
            }}
          >
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!pagination.hasPrev}
            >
              ← Prev
            </button>
            <span>
              Page {pagination.page} of {pagination.totalPages}(
              {pagination.total} users)
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={!pagination.hasNext}
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* ── Logs Tab ── */}
      {activeTab === "logs" && <AuditLogTable />}
    </div>
  );
};

export default AdminPanel;
