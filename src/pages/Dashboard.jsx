import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import useAuth from "../context/useAuth.js";
import "./Accounts/AuthPages.css";

const roleLabels = {
  student: "O‘quvchi",
  teacher: "O‘qituvchi",
  admin: "Administrator",
};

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
      setError(requestError.message || "Hisobdan chiqib bo‘lmadi.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="auth-dashboard">
      <h1>EduFlow hisobingiz</h1>
      <p>
        <strong>{user?.name}</strong> sifatida kirdingiz
        {" "}({roleLabels[user?.role] || "Foydalanuvchi"}).
      </p>
      {error && <p className="auth-feedback" role="alert">{error}</p>}
      <Button type="button" onClick={handleLogout} disabled={isLoggingOut}>
        {isLoggingOut ? "Hisobdan chiqilmoqda..." : "Hisobdan chiqish"}
      </Button>
      <p><Link className="auth-link" to="/">Bosh sahifaga qaytish</Link></p>
    </main>
  );
}
