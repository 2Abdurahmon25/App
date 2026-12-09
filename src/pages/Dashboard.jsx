import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import Navbar from "../components/Navbar";
import useAuth from "../context/useAuth.js";
import StudentDashboard from "./dashboard/StudentDashboard.jsx";
import TeacherDashboard from "./dashboard/TeacherDashboard.jsx";
import "./Dashboard.css";

const roleLabels = {
  student: "O‘quvchi",
  teacher: "O‘qituvchi",
  admin: "Administrator",
};

export default function Dashboard() {
  const { user, request, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isStudent = user?.role === "student";
  const isTeacher = user?.role === "teacher";
  const firstName = user?.name?.trim().split(/\s+/)[0] || "Foydalanuvchi";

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
    <div className="dashboard-page">
      <Navbar />
      <main className="dashboard-main">
        <section className="dashboard-welcome">
          <div className="dashboard-welcome-info">
            <span className="dashboard-role-badge">
              {roleLabels[user?.role] || "Foydalanuvchi"}
            </span>
            <h1>Salom, {firstName}</h1>
            <p>
              {isTeacher
                ? "Kurslaringizni boshqaring, o‘quv rejani yangilang va o‘quvchilarga sifatli material taqdim eting."
                : "O‘qishni davom ettiring, jarayoningizni kuzatib boring va keyingi maqsadga qadam qo‘ying."}
            </p>
            {user?.email && (
              <span className="dashboard-welcome-email">{user.email}</span>
            )}
          </div>

          <div className="dashboard-welcome-actions">
            <Link className="btn btn-secondary" to="/#courses">
              Kurslarni ko‘rish
            </Link>
            <Button type="button" onClick={handleLogout} disabled={isLoggingOut}>
              {isLoggingOut ? "Chiqilmoqda…" : "Hisobdan chiqish"}
            </Button>
          </div>

          {error && (
            <p className="dashboard-account-error" role="alert">
              {error}
            </p>
          )}
        </section>

        {isStudent && <StudentDashboard request={request} />}
        {isTeacher && <TeacherDashboard request={request} />}
        {!isStudent && !isTeacher && (
          <div className="state-box">
            <h2>Administrator kabineti</h2>
            <p>
              Bu kabinetda hozircha faqat kurslarni ko‘rish imkoniyati mavjud.
            </p>
            <Link className="btn btn-primary" to="/#courses">
              Kurslarni ko‘rish
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
