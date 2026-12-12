import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "./Button.jsx";
import useAuth from "../context/useAuth.js";
import "../pages/Dashboard.css";

const teacherNavigation = [
  { label: "Overview", to: "/teacher/dashboard", active: "overview", icon: "◫" },
  { label: "My Courses", to: "/manage/courses", active: "manage", icon: "▤" },
  { label: "Students", to: "/teacher/students", active: "students", icon: "♙" },
  { label: "Analytics", to: "/teacher/analytics", active: "analytics", icon: "▥" },
];
const adminNavigation = [
  { label: "Overview", to: "/admin/dashboard", active: "admin-overview", icon: "◫" },
  { label: "Manage Courses", to: "/manage/courses", active: "manage", icon: "▤" },
];

function getInitials(name) {
  return String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase())
    .join("") || "S";
}

const navigation = [
  { label: "Overview", section: "overview", icon: "◫" },
  { label: "My Courses", section: "courses", icon: "▤" },
  { label: "Explore Courses", to: "/courses", active: "explore", icon: "⌕" },
  { label: "Assignments", section: "assignments", icon: "□" },
  { label: "Schedule", section: "schedule", icon: "▦" },
  { label: "Messages", section: "messages", icon: "✉" },
  { label: "Grades", section: "grades", icon: "✓" },
  { label: "Certificates", section: "certificates", icon: "◇" },
  { label: "Resources", section: "resources", icon: "▧" },
  { label: "Settings", section: "settings", icon: "⚙" },
  { label: "Help & Support", section: "help", icon: "?" },
];

export default function DashboardSidebar({ activeItem = "" }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const displayName = user?.name || "Hisob egasi";
  const activeSection = location.hash.slice(1) || "overview";
  const isManager = user?.role === "teacher" || user?.role === "admin";
  const visibleNavigation = user?.role === "admin"
    ? adminNavigation
    : user?.role === "teacher"
      ? teacherNavigation
      : navigation;

  async function handleLogout() {
    setIsLoggingOut(true);
    setLogoutError("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setLogoutError(requestError.message || "Hisobdan chiqib bo‘lmadi.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  function closeMenu() {
    setIsNavOpen(false);
  }

  return (
    <>
      {isNavOpen && (
        <button
          type="button"
          className="dashboard-sidebar-backdrop"
          aria-label="Menyuni yopish"
          onClick={closeMenu}
        />
      )}

      <aside className={`dashboard-sidebar ${isNavOpen ? "is-open" : ""}`}>
        <Link className="dashboard-brand" to="/" aria-label="Edu bosh sahifasi" onClick={closeMenu}>
          edu<span>.</span>
        </Link>

        <p className="dashboard-nav-label">LEARNING SPACE</p>
        <nav
          className="dashboard-nav"
          aria-label={isManager ? "Boshqaruv navigatsiyasi" : "Talaba navigatsiyasi"}
        >
          {visibleNavigation.map((item) => item.to ? (
            <Link
              key={item.label}
              className={`dashboard-nav-link ${activeItem === item.active ? "is-active" : ""}`}
              to={item.to}
              onClick={closeMenu}
            >
              <span className="dashboard-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ) : (
            <Link
              key={item.label}
              className={`dashboard-nav-link ${
                location.pathname === "/dashboard" && activeSection === item.section
                  ? "is-active"
                  : ""
              }`}
              to={`/dashboard#${item.section}`}
              onClick={closeMenu}
            >
              <span className="dashboard-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
          {user?.role === "teacher" && (
            <Link
              className={`dashboard-nav-link ${activeItem === "manage" ? "is-active" : ""}`}
              to="/manage/courses"
              onClick={closeMenu}
            >
              <span className="dashboard-nav-icon" aria-hidden="true">✎</span>
              <span>Kurslarni boshqarish</span>
            </Link>
          )}
        </nav>

        <div className="dashboard-sidebar-footer">
          <div className="dashboard-profile">
            <span className="dashboard-avatar" aria-hidden="true">
              {getInitials(displayName)}
            </span>
            <span className="dashboard-profile-copy">
              <strong>{displayName}</strong>
              <small>{user?.email || "User account"}</small>
            </span>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="dashboard-logout"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <span aria-hidden="true">↪</span>
            {isLoggingOut ? "Chiqilmoqda..." : "Hisobdan chiqish"}
          </Button>
          {logoutError && <p className="dashboard-logout-error" role="alert">{logoutError}</p>}
        </div>
      </aside>

      <header className="dashboard-mobile-header">
        <button
          className="dashboard-menu-toggle"
          type="button"
          aria-label={isNavOpen ? "Menyuni yopish" : "Menyuni ochish"}
          aria-expanded={isNavOpen}
          onClick={() => setIsNavOpen((open) => !open)}
        >
          <span aria-hidden="true">☰</span>
        </button>
        <Link className="dashboard-brand" to="/" onClick={closeMenu}>
          edu<span>.</span>
        </Link>
        <span className="dashboard-mobile-avatar" aria-label={displayName}>
          {getInitials(displayName)}
        </span>
      </header>
    </>
  );
}
