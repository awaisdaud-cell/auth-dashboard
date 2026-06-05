import { useState, useEffect, createContext, useContext } from "react";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Decode the JWT to get user info without a DB call
  const decodeToken = (token) => {
    try {
      // JWT payload is base64url encoded — decode it
      const base64Payload = token.split(".")[1];
      const payload = JSON.parse(atob(base64Payload));

      // Check if expired before using
      if (payload.exp * 1000 < Date.now()) {
        localStorage.removeItem("accessToken");
        return null;
      }
      return payload;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (token) {
      const decoded = decodeToken(token);
      setUser(decoded); // { userId, email, roles: ['admin'], exp, ... }
    }
    setLoading(false);
  }, []);

  const login = (token) => {
    localStorage.setItem("accessToken", token);
    setUser(decodeToken(token));
  };

  // inside AuthProvider in useAuth.js — replace the logout function

  const logout = async () => {
    const token = localStorage.getItem("accessToken");

    try {
      // Tell the backend to revoke the refresh token in DB
      // and clear the HTTP-only cookie server-side
      await fetch("http://localhost:5000/auth/logout", {
        method: "POST",
        credentials: "include", // sends the refresh token cookie
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch (err) {
      // Even if the server call fails, we still clear local state
      // The refresh token will naturally expire in 7 days
      console.warn(
        "Server logout failed — clearing local session anyway:",
        err.message,
      );
    }

    // Always clear local state regardless of server response
    localStorage.removeItem("accessToken");
    setUser(null);
  };

  const hasRole = (role) => user?.roles?.includes(role) ?? false;
  const hasAnyRole = (roles) => roles.some((r) => user?.roles?.includes(r));

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, hasRole, hasAnyRole }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
