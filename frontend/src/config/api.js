// Centralized API configuration
// Switch between HTTP (dev) and HTTPS/mTLS (secure) with one env variable

const BASE_URL =
  process.env.REACT_APP_USE_MTLS === "true"
    ? "https://localhost:5443" // mTLS port
    : "http://localhost:5000"; // plain HTTP port

// ── Fetch wrapper with automatic token refresh ────────────────────────────────
// Every API call goes through this function
// Handles: auth headers, cookie credentials, 401 auto-refresh

let isRefreshing = false;
let refreshWaiters = []; // queue of calls waiting for a fresh token

const apiFetch = async (path, options = {}) => {
  const token = localStorage.getItem("accessToken");

  const config = {
    ...options,
    credentials: "include", // always send cookies (refresh token)
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  };

  let res = await fetch(`${BASE_URL}${path}`, config);

  // ── Auto-refresh on 401 TOKEN_EXPIRED ────────────────────────────────────
  if (res.status === 401) {
    const body = await res.json().catch(() => ({}));

    if (body.code === "TOKEN_EXPIRED") {
      // Only one refresh request at a time — queue others
      if (!isRefreshing) {
        isRefreshing = true;

        try {
          const refreshRes = await fetch(`${BASE_URL}/auth/refresh`, {
            method: "POST",
            credentials: "include", // sends the HTTP-only refresh token cookie
          });

          if (refreshRes.ok) {
            const { accessToken } = await refreshRes.json();
            localStorage.setItem("accessToken", accessToken);

            // Resolve all queued requests with the new token
            refreshWaiters.forEach((resolve) => resolve(accessToken));
            refreshWaiters = [];
          } else {
            // Refresh failed — session is dead, log out
            localStorage.removeItem("accessToken");
            window.location.href = "/login";
            return;
          }
        } finally {
          isRefreshing = false;
        }
      } else {
        // Another request is already refreshing — wait for it
        await new Promise((resolve) => refreshWaiters.push(resolve));
      }

      // Retry the original request with the new token
      const newToken = localStorage.getItem("accessToken");
      config.headers["Authorization"] = `Bearer ${newToken}`;
      res = await fetch(`${BASE_URL}${path}`, config);
    }
  }

  return res;
};

export { BASE_URL, apiFetch };
