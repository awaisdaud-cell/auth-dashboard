import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

// Wraps any route that requires authentication
// Optionally requires a specific role
const ProtectedRoute = ({ children, requiredRoles = [] }) => {
  const { user, loading } = useAuth();

  if (loading) return <div>Loading...</div>;

  // Not logged in at all
  if (!user) return <Navigate to="/login" replace />;

  // Logged in but doesn't have the required role
  if (requiredRoles.length > 0) {
    const hasRole = requiredRoles.some((r) => user.roles?.includes(r));
    if (!hasRole) return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default ProtectedRoute;
