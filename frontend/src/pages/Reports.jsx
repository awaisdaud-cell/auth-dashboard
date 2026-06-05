import { useState, useEffect } from "react";

const Reports = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/dashboard/reports", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
          credentials: "include",
        });

        if (res.status === 403) {
          throw new Error("Access denied — Admin or Manager role required");
        }
        if (!res.ok) throw new Error("Failed to load reports");

        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, []);

  if (loading) return <div style={s.centered}>Loading reports…</div>;
  if (error)
    return (
      <div style={s.centered}>
        <span style={{ color: "#993C1D" }}>⚠ {error}</span>
      </div>
    );
  if (!data) return null;

  // Find the busiest login day
  const maxCount = Math.max(...data.loginStats.map((d) => Number(d.count)), 1);

  return (
    <div style={s.page}>
      <div style={s.container}>
        <h1 style={s.title}>Reports</h1>
        <p style={s.subtitle}>Login activity for the last 7 days</p>

        {/* ── Stat cards ── */}
        <div style={s.statGrid}>
          {[
            {
              label: "Failed logins (7d)",
              value: data.failedLogins,
              color: data.failedLogins > 10 ? "#993C1D" : "#111",
              bg: data.failedLogins > 10 ? "#ffecec" : "#fff",
              note: data.failedLogins > 10 ? "⚠ Suspicious activity" : null,
            },
            {
              label: "New users (7d)",
              value: data.newUsers,
              color: "#1D9E75",
              bg: "#edfaf4",
            },
            {
              label: "Total login days tracked",
              value: data.loginStats.length,
              color: "#534AB7",
              bg: "#f3f0ff",
            },
          ].map((card) => (
            <div
              key={card.label}
              style={{ ...s.statCard, background: card.bg }}
            >
              <div style={{ fontSize: 32, fontWeight: 800, color: card.color }}>
                {card.value}
              </div>
              <div style={{ fontSize: 13, color: "#666", marginTop: 4 }}>
                {card.label}
              </div>
              {card.note && (
                <div
                  style={{
                    fontSize: 11,
                    color: "#993C1D",
                    marginTop: 4,
                    fontWeight: 600,
                  }}
                >
                  {card.note}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* ── Bar chart — pure CSS/HTML, no library needed ── */}
        <div style={s.card}>
          <h2 style={s.cardTitle}>Daily Login Activity</h2>
          {data.loginStats.length === 0 ? (
            <p style={{ color: "#999", fontSize: 13 }}>
              No login data for this period.
            </p>
          ) : (
            <div style={s.chart}>
              {data.loginStats.map((day) => {
                const count = Number(day.count);
                const height = Math.max(4, (count / maxCount) * 180);
                return (
                  <div key={day.date} style={s.barGroup}>
                    {/* Count label */}
                    <span style={s.barCount}>{count}</span>
                    {/* Bar */}
                    <div
                      style={{ ...s.bar, height }}
                      title={`${count} logins on ${day.date}`}
                    />
                    {/* Date label */}
                    <span style={s.barLabel}>
                      {new Date(day.date).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Raw data table ── */}
        <div style={s.card}>
          <h2 style={s.cardTitle}>Raw Data</h2>
          <table style={s.table}>
            <thead>
              <tr style={s.theadRow}>
                <th style={s.th}>Date</th>
                <th style={s.th}>Successful Logins</th>
              </tr>
            </thead>
            <tbody>
              {data.loginStats.length === 0 && (
                <tr>
                  <td colSpan={2} style={{ ...s.td, color: "#999" }}>
                    No data
                  </td>
                </tr>
              )}
              {data.loginStats.map((day, i) => (
                <tr
                  key={day.date}
                  style={{ background: i % 2 === 0 ? "#fafafa" : "#fff" }}
                >
                  <td style={s.td}>
                    {new Date(day.date).toLocaleDateString("en-US", {
                      weekday: "short",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </td>
                  <td style={{ ...s.td, fontWeight: 600, color: "#1D9E75" }}>
                    {day.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const s = {
  page: { background: "#f7f8fa", minHeight: "100vh", padding: "24px 16px" },
  centered: { textAlign: "center", padding: 60, fontSize: 15, color: "#666" },
  container: { maxWidth: 900, margin: "0 auto" },
  title: { margin: "0 0 4px", fontSize: 26, fontWeight: 800, color: "#111" },
  subtitle: { margin: "0 0 24px", color: "#888", fontSize: 14 },
  statGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 16,
    marginBottom: 20,
  },
  statCard: {
    padding: "20px 24px",
    borderRadius: 12,
    boxShadow: "0 1px 6px rgba(0,0,0,0.07)",
    border: "1px solid #eee",
  },
  card: {
    background: "#fff",
    borderRadius: 12,
    padding: "24px",
    boxShadow: "0 1px 6px rgba(0,0,0,0.07)",
    marginBottom: 20,
  },
  cardTitle: {
    margin: "0 0 20px",
    fontSize: 16,
    fontWeight: 700,
    color: "#111",
  },
  chart: {
    display: "flex",
    alignItems: "flex-end",
    gap: 12,
    height: 220,
    padding: "0 8px",
    borderBottom: "2px solid #eee",
  },
  barGroup: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    minWidth: 32,
  },
  barCount: { fontSize: 11, color: "#888", fontWeight: 600 },
  bar: {
    width: "100%",
    maxWidth: 48,
    background: "linear-gradient(180deg, #534AB7 0%, #7B74D4 100%)",
    borderRadius: "4px 4px 0 0",
    transition: "height 0.4s ease",
  },
  barLabel: {
    fontSize: 10,
    color: "#aaa",
    textAlign: "center",
    lineHeight: 1.2,
  },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  theadRow: { background: "#f5f5f5" },
  th: {
    padding: "10px 16px",
    textAlign: "left",
    fontWeight: 600,
    color: "#555",
  },
  td: {
    padding: "10px 16px",
    borderBottom: "1px solid #f0f0f0",
    color: "#333",
  },
};

export default Reports;
