import { Navigate, useLocation } from "react-router-dom";
import useAuth from "../context/useAuth.js";
import { appendNextParam } from "../utils/redirect.js";

export default function RequireAuth({ children, roles }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <main className="auth-page">
        <p role="status">Sessiyangiz tiklanmoqda...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <Navigate
        to={appendNextParam("/login", `${location.pathname}${location.search}${location.hash}`)}
        replace
        state={{ from: location }}
      />
    );
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
