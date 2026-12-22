import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "./Button.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import { getAvatarStyle, getInitials, getProfile } from "../utils/profile.js";
import "../pages/Dashboard.css";

const teacherNavigation = [
  { label: "sidebar.overview", to: "/teacher/dashboard", active: "overview", icon: "◫" },
  { label: "sidebar.myCourses", to: "/manage/courses", active: "manage", icon: "▤" },
  { label: "sidebar.students", to: "/teacher/students", active: "students", icon: "♙" },
  { label: "sidebar.analytics", to: "/teacher/analytics", active: "analytics", icon: "▥" },
  { label: "sidebar.learningTools", to: "/teacher/learning-tools", active: "learning-tools", icon: "✎" },
  { label: "sidebar.settings", to: "/settings", active: "settings", icon: "⚙" },
];
const adminNavigation = [
  { label: "sidebar.overview", to: "/admin/dashboard", active: "admin-overview", icon: "◫" },
  { label: "sidebar.manageCourses", to: "/manage/courses", active: "manage", icon: "▤" },
  { label: "sidebar.settings", to: "/settings", active: "settings", icon: "⚙" },
];

const navigation = [
  { label: "sidebar.overview", section: "overview", icon: "◫" },
  { label: "sidebar.myCourses", section: "courses", icon: "▤" },
  { label: "sidebar.exploreCourses", to: "/courses", active: "explore", icon: "⌕" },
  { label: "sidebar.grades", section: "quiz-results", icon: "✓" },
  { label: "sidebar.quizzes", section: "quizzes", icon: "✓" },
  { label: "sidebar.announcements", section: "announcements", icon: "✉" },
  { label: "sidebar.bookmarks", section: "bookmarks", icon: "☆" },
  { label: "sidebar.certificates", section: "certificates", icon: "◇" },
  { label: "sidebar.resources", section: "resources", icon: "▧" },
  { label: "sidebar.settings", to: "/settings", active: "settings", icon: "⚙" },
  { label: "sidebar.help", section: "help", icon: "?" },
];

export default function DashboardSidebar({ activeItem = "" }) {
  const { user, logout, updateProfile } = useAuth();
  const { theme, setTheme, language, setLanguage, t } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const displayName = user?.name || t("dashboard.accountOwner");
  const profile = getProfile(user);
  const avatarStyle = getAvatarStyle(profile.avatarColor);
  const avatarContent = profile.avatarIcon || getInitials(displayName);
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
      setLogoutError(requestError.message || t("sidebar.logoutFailed"));
    } finally {
      setIsLoggingOut(false);
    }
  }

  function closeMenu() {
    setIsNavOpen(false);
  }

  function savePreference(patch) {
    if (!user) return;
    updateProfile({ profile: patch }).catch(() => {
      // Local preference still applies even if syncing fails.
    });
  }

  return (
    <>
      {isNavOpen && (
        <button
          type="button"
          className="dashboard-sidebar-backdrop"
          aria-label={t("sidebar.closeMenu")}
          onClick={closeMenu}
        />
      )}

      <aside className={`dashboard-sidebar ${isNavOpen ? "is-open" : ""}`}>
        <Link className="dashboard-brand" to="/" aria-label={t("sidebar.home")} onClick={closeMenu}>
          EduFlow<span>.</span>
        </Link>

        <p className="dashboard-nav-label">{t("sidebar.learningSpace")}</p>
        <nav
          className="dashboard-nav"
          aria-label={t(isManager ? "sidebar.managementNavigation" : "sidebar.studentNavigation")}
        >
          {visibleNavigation.map((item) => item.to ? (
            <Link
              key={item.label}
              className={`dashboard-nav-link ${
                activeItem === item.active || location.pathname === item.to ? "is-active" : ""
              }`}
              to={item.to}
              onClick={closeMenu}
            >
              <span className="dashboard-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{t(item.label)}</span>
            </Link>
          ) : (
            <Link
              key={item.label}
              className={`dashboard-nav-link ${
                location.pathname.endsWith("/dashboard") && activeSection === item.section
                  ? "is-active"
                  : ""
              }`}
              to={`/student/dashboard#${item.section}`}
              onClick={closeMenu}
            >
              <span className="dashboard-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{t(item.label)}</span>
            </Link>
          ))}
        </nav>

        <div className="dashboard-sidebar-footer">
          <div className="dashboard-profile" title={profile.bio || undefined}>
            <span className="dashboard-avatar" style={avatarStyle} aria-hidden="true">
              {avatarContent}
            </span>
            <span className="dashboard-profile-copy">
              <strong>{displayName}</strong>
              <small>{user?.email || t("sidebar.userAccount")}</small>
              {profile.bio && <span className="dashboard-profile-bio">{profile.bio}</span>}
            </span>
          </div>
          <div className="dashboard-sidebar-preferences">
            <div className="dashboard-sidebar-theme" role="group" aria-label={t("preferences.appearance")}>
              {["light", "dark"].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={theme === mode}
                  className={theme === mode ? "is-active" : ""}
                  onClick={() => {
                    setTheme(mode);
                    savePreference({ theme: mode });
                  }}
                >
                  {t(`preferences.${mode}`)}
                </button>
              ))}
            </div>
            <div className="dashboard-sidebar-language" role="group" aria-label={t("preferences.language")}>
              {["uz", "ru", "en"].map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={language === code}
                  className={language === code ? "is-active" : ""}
                  onClick={() => {
                    setLanguage(code);
                    savePreference({ language: code });
                  }}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="dashboard-logout"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <span aria-hidden="true">↪</span>
            {isLoggingOut ? t("sidebar.loggingOut") : t("sidebar.logout")}
          </Button>
          {logoutError && <p className="dashboard-logout-error" role="alert">{logoutError}</p>}
        </div>
      </aside>

      <header className="dashboard-mobile-header">
        <button
          className="dashboard-menu-toggle"
          type="button"
          aria-label={isNavOpen ? t("sidebar.closeMenu") : t("sidebar.openMenu")}
          aria-expanded={isNavOpen}
          onClick={() => setIsNavOpen((open) => !open)}
        >
          <span aria-hidden="true">☰</span>
        </button>
        <Link className="dashboard-brand" to="/" onClick={closeMenu}>
          EduFlow<span>.</span>
        </Link>
        <span className="dashboard-mobile-avatar" style={avatarStyle} aria-label={displayName}>
          {avatarContent}
        </span>
      </header>
    </>
  );
}
