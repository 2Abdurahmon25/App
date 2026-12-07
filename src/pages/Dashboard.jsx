import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import useAuth from "../context/useAuth.js";
import "./Accounts/AuthPages.css";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    setError("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Logout could not be completed.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="auth-dashboard">
      <h1>Your EduFlow account</h1>
      <p>Signed in as <strong>{user?.name}</strong> ({user?.role}).</p>
      {error && <p className="auth-feedback" role="alert">{error}</p>}
      <Button type="button" onClick={handleLogout} disabled={isLoggingOut}>
        {isLoggingOut ? "Signing out..." : "Sign out"}
      </Button>
      <p><Link className="auth-link" to="/">Return to home</Link></p>
    </main>
  );
}
