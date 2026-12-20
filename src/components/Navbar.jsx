import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import "./Navbar.css";

function Navbar() {
  const { user, isLoading } = useAuth();
  const { theme, setTheme, language, setLanguage, t } = usePreferences();
  const location = useLocation();
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);

  const isDashboard = location.pathname === "/dashboard";
  const canManageCourses = user?.role === "teacher" || user?.role === "admin";

  function closePreferences() {
    setPreferencesOpen(false);
  }

  useEffect(() => {
    if (!preferencesOpen) return undefined;
    const menuButton = menuButtonRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        closePreferences();
        return;
      }
      if (event.key !== "Tab") return;

      const focusableElements = drawerRef.current?.querySelectorAll(
        'a[href], button:not([disabled])',
      );
      if (!focusableElements?.length) return;
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      menuButton?.focus();
    };
  }, [preferencesOpen]);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link
          className="navbar-logo"
          to="/"
          aria-label={`EduFlow · ${t("nav.home")}`}
          onClick={closePreferences}
        >
          EduFlow<span className="navbar-logo-dot" aria-hidden="true">.</span>
        </Link>

        <nav className="navbar-links" aria-label={t("preferences.navigation")}>
          <Link to="/" className={location.pathname === "/" ? "is-active" : ""}>
            {t("nav.home")}
          </Link>
          <Link to="/courses">{t("nav.courses")}</Link>
          {canManageCourses && <Link to="/manage/courses">{t("nav.manageCourses")}</Link>}
          <Link to="/#about">{t("nav.about")}</Link>
          <Link to="/#contact">{t("nav.contact")}</Link>
        </nav>

        <div className="navbar-actions">
          {!isLoading && user ? (
            <Link
              to="/dashboard"
              className={`navbar-user-pill ${isDashboard ? "is-active" : ""}`}
            >
              <span className="navbar-user-avatar" aria-hidden="true">
                {user.name?.charAt(0)?.toUpperCase() || "E"}
              </span>
              <span>{t("nav.dashboard")}</span>
            </Link>
          ) : (
            <>
              <Link to="/login" className="login-link">
                {t("nav.login")}
              </Link>
              <Link className="btn btn-primary navbar-cta" to="/create-account">
                {t("nav.getStarted")}
              </Link>
            </>
          )}

          <button
            type="button"
            className="navbar-menu-toggle"
            ref={menuButtonRef}
            aria-expanded={preferencesOpen}
            aria-controls="preferences-drawer"
            aria-label={preferencesOpen ? t("preferences.close") : t("preferences.title")}
            onClick={() => setPreferencesOpen((open) => !open)}
          >
            <span aria-hidden="true">☰</span>
          </button>
        </div>
      </div>

      {preferencesOpen && (
        <>
          <button
            type="button"
            className="preferences-backdrop"
            aria-label={t("preferences.close")}
            onClick={closePreferences}
          />
          <aside
            id="preferences-drawer"
            className="preferences-drawer"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="preferences-title"
          >
            <div className="preferences-drawer-heading">
              <h2 id="preferences-title">{t("preferences.title")}</h2>
              <button
                type="button"
                className="preferences-close"
                ref={closeButtonRef}
                aria-label={t("preferences.close")}
                onClick={closePreferences}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <nav className="preferences-drawer-nav" aria-label={t("preferences.navigation")}>
              <Link to="/" onClick={closePreferences}>{t("nav.home")}</Link>
              <Link to="/courses" onClick={closePreferences}>{t("nav.courses")}</Link>
              {canManageCourses && (
                <Link to="/manage/courses" onClick={closePreferences}>{t("nav.manageCourses")}</Link>
              )}
              <Link to="/#about" onClick={closePreferences}>{t("nav.about")}</Link>
              <Link to="/#contact" onClick={closePreferences}>{t("nav.contact")}</Link>
              {!isLoading && user ? (
                <Link to="/dashboard" onClick={closePreferences}>
                  {t("nav.myDashboard")} ({user.name})
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={closePreferences}>{t("nav.login")}</Link>
                  <Link to="/create-account" onClick={closePreferences}>{t("nav.register")}</Link>
                </>
              )}
            </nav>

            <section className="preferences-section" aria-labelledby="appearance-title">
              <h3 id="appearance-title">{t("preferences.appearance")}</h3>
              <div className="preferences-theme-toggle" role="group" aria-label={t("preferences.appearance")}>
                {["light", "dark"].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={theme === mode}
                    className={theme === mode ? "is-active" : ""}
                    onClick={() => setTheme(mode)}
                  >
                    <span aria-hidden="true">{mode === "light" ? "☼" : "◐"}</span>
                    {t(`preferences.${mode}`)}
                  </button>
                ))}
              </div>
            </section>

            <section className="preferences-section" aria-labelledby="language-title">
              <h3 id="language-title">{t("preferences.language")}</h3>
              <div className="preferences-language-list" role="group" aria-label={t("preferences.language")}>
                {[
                  ["uz", "O‘zbekcha"],
                  ["ru", "Русский"],
                  ["en", "English"],
                ].map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={language === code}
                    className={language === code ? "is-active" : ""}
                    onClick={() => setLanguage(code)}
                  >
                    <span>{label}</span>
                    {language === code && <span aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </>
      )}
    </header>
  );
}

export default Navbar;
