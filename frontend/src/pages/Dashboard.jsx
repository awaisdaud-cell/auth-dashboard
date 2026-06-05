import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";

// Subcomponents for each role view
const AdminView = ({ data }) => (
  <div>
    <h2>Admin Dashboard</h2>
    <div className="stats-grid">
      <div className="stat-card">
        <h3>Total Users</h3>
        <p>{data.stats.totalUsers}</p>
      </div>
      <div className="stat-card">
        <h3>Active Users</h3>
        <p>{data.stats.activeUsers}</p>
      </div>
      <div className="stat-card">
        <h3>Role Distribution</h3>
        {Object.entries(data.stats.roleDistribution).map(([role, count]) => (
          <p key={role}>
            {role}: {count}
          </p>
        ))}
      </div>
    </div>
    <h3>Recent Logins</h3>
    <table>
      <thead>
        <tr>
          <th>User</th>
          <th>IP</th>
          <th>Time</th>
        </tr>
      </thead>
      <tbody>
        {data.recentLogins.map((log, i) => (
          <tr key={i}>
            <td>
              {log.user} ({log.email})
            </td>
            <td>{log.ip}</td>
            <td>{new Date(log.time).toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const ManagerView = ({ data }) => (
  <div>
    <h2>Manager Dashboard</h2>
    <p>Active Users: {data.stats.totalActiveUsers}</p>
    <h3>Recent Signups</h3>
    <ul>
      {data.recentSignups.map((u) => (
        <li key={u.email}>
          {u.first_name} {u.last_name} — {u.email} ({u.oauth_provider})
        </li>
      ))}
    </ul>
  </div>
);

const UserView = ({ data }) => (
  <div>
    <h2>My Dashboard</h2>
    <p>Welcome, {data.profile?.first_name}!</p>
    <p>Email: {data.profile?.email}</p>
    <p>Last login: {new Date(data.profile?.last_login).toLocaleString()}</p>
    <h3>Recent Login History</h3>
    <ul>
      {data.loginHistory.map((log, i) => (
        <li key={i}>
          {new Date(log.created_at).toLocaleString()} — {log.ip_address}
        </li>
      ))}
    </ul>
  </div>
);

// ── Main Dashboard page ───────────────────────────────────────────────────────
const Dashboard = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/dashboard", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
          credentials: "include",
        });

        if (!res.ok) throw new Error("Failed to fetch dashboard");
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) return <div>Loading dashboard...</div>;
  if (error) return <div>Error: {error}</div>;
  if (!data) return null;

  // Render the right view based on the role returned by the API
  // (double-checked — frontend role from JWT, backend data from DB)
  switch (data.role) {
    case "admin":
      return <AdminView data={data} />;
    case "manager":
      return <ManagerView data={data} />;
    default:
      return <UserView data={data} />;
  }
};

export default Dashboard;
