import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import { buildAuthLink } from "../utils/redirect.js";
import { getRewardsSummary } from "../api/rewards.js";
import AvatarBadge from "./AvatarBadge.jsx";
import "./Navbar.css";

const LANGUAGE_OPTIONS = [
  ["uz", "O‘zbekcha"],
  ["ru", "Русский"],
  ["en", "English"],
];

function Navbar() {
  const { user, isLoading, request } = useAuth();
  const { theme, setTheme, language, setLanguage, t } = usePreferences();
  const location = useLocation();
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [sparksBalance, setSparksBalance] = useState(null);
  const menuButtonRef = useRef(null);
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);
  const languageButtonRef = useRef(null);
  const languagePanelRef = useRef(null);
  const isThemeTransitioningRef = useRef(false);

  const isDashboard = location.pathname === "/dashboard";
  const canManageCourses = user?.role === "teacher" || user?.role === "admin";
  const loginLink = buildAuthLink("/login", location);
  const registerLink = buildAuthLink("/create-account", location);
  const isDark = theme === "dark";

  function closePreferences() {
    setPreferencesOpen(false);
    setLanguageOpen(false);
  }

  function closeLanguage(returnFocus = false) {
    setLanguageOpen(false);
    if (returnFocus) languageButtonRef.current?.focus();
  }

  useEffect(() => {
    if (user?.role !== "student") {
      return undefined;
    }
    let active = true;
    getRewardsSummary(request)
      .then((summary) => {
        if (active) setSparksBalance(summary?.sparksBalance ?? null);
      })
      .catch(() => {
        if (active) setSparksBalance(null);
      });
    return () => { active = false; };
  }, [user?.role, user?.id, request]);

  useEffect(() => {
    if (!languageOpen) return undefined;
    languagePanelRef.current
      ?.querySelector('[aria-pressed="true"], button')
      ?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeLanguage(true);
      }
    }
    function handlePointerDown(event) {
      if (
        !languagePanelRef.current?.contains(event.target)
        && !languageButtonRef.current?.contains(event.target)
      ) {
        setLanguageOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [languageOpen]);

  useEffect(() => {
    if (!preferencesOpen) return undefined;
    const menuButton = menuButtonRef.current;
    const savedScrollX = window.scrollX;
    const savedScrollY = window.scrollY;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    // Focus close button without triggering browser auto-scroll to the top.
    closeButtonRef.current?.focus({ preventScroll: true });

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
      document.body.style.paddingRight = previousPaddingRight;
      menuButton?.focus({ preventScroll: true });
      if (window.scrollX !== savedScrollX || window.scrollY !== savedScrollY) {
        window.scrollTo({ left: savedScrollX, top: savedScrollY, behavior: "instant" });
      }
    };
  }, [preferencesOpen]);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link
          className="navbar-logo"
          to="/"
          aria-label={`Academia · ${t("nav.home")}`}
          onClick={closePreferences}
        >
          Academia<span className="navbar-logo-dot" aria-hidden="true">.</span>
        </Link>

        <nav className="navbar-links" aria-label={t("preferences.navigation")}>
          <Link to="/" className={location.pathname === "/" ? "is-active" : ""}>
            {t("nav.home")}
          </Link>
          <Link to="/courses">{t("nav.courses")}</Link>
          {canManageCourses && <Link to="/manage/courses">{t("nav.manageCourses")}</Link>}
          <Link to="/leaderboard">{t("nav.leaderboard")}</Link>
          <Link to="/how-sparks-work" className="navbar-nav-hideable">{t("nav.howSparks")}</Link>
          <Link to="/about">{t("nav.about")}</Link>
        </nav>

        <div className="navbar-actions">
          <div className="navbar-desktop-controls">
            <button
              type="button"
              className={`navbar-icon-button theme-toggle-btn${isDark ? " is-dark" : ""}`}
              aria-label={t(isDark ? "preferences.switchToLight" : "preferences.switchToDark")}
              aria-pressed={isDark}
              title={t(isDark ? "preferences.switchToLight" : "preferences.switchToDark")}
              onClick={(event) => {
                if (isThemeTransitioningRef.current) return;
                const nextTheme = isDark ? "light" : "dark";
                const prefersReducedMotion =
                  typeof window !== "undefined"
                  && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

                if (
                  prefersReducedMotion
                  || typeof document.startViewTransition !== "function"
                ) {
                  document.documentElement.dataset.theme = nextTheme;
                  window.localStorage.setItem("edu-theme", nextTheme);
                  setTheme(nextTheme);
                  return;
                }

                const rect = event.currentTarget.getBoundingClientRect();
                const x = rect.left + rect.width / 2;
                const y = rect.top + rect.height / 2;
                const endRadius = Math.ceil(Math.hypot(
                  Math.max(x, window.innerWidth - x),
                  Math.max(y, window.innerHeight - y),
                ));
                const root = document.documentElement;

                // Pass the icon's exact viewport position to the CSS view-transition animation.
                root.style.setProperty("--theme-reveal-x", `${x}px`);
                root.style.setProperty("--theme-reveal-y", `${y}px`);
                root.style.setProperty("--theme-reveal-radius", `${endRadius}px`);

                isThemeTransitioningRef.current = true;
                const transition = document.startViewTransition(() => {
                  root.dataset.theme = nextTheme;
                  window.localStorage.setItem("edu-theme", nextTheme);
                  flushSync(() => {
                    setTheme(nextTheme);
                  });
                });

                transition.finished
                  .catch(() => {})
                  .finally(() => {
                    root.style.removeProperty("--theme-reveal-x");
                    root.style.removeProperty("--theme-reveal-y");
                    root.style.removeProperty("--theme-reveal-radius");
                    isThemeTransitioningRef.current = false;
                  });
              }}
            >
              <svg
                className="theme-morph-svg"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <mask id="navbar-moon-mask">
                  <rect x="0" y="0" width="24" height="24" fill="white" />
                  <circle className="theme-morph-cutout" cx="17" cy="7" r="6" fill="black" />
                </mask>
                <circle
                  className="theme-morph-core"
                  cx="12"
                  cy="12"
                  r="5"
                  fill="currentColor"
                  mask="url(#navbar-moon-mask)"
                />
                <g className="theme-morph-rays">
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </g>
              </svg>
            </button>

            <div className="navbar-language">
              <button
                type="button"
                className="navbar-icon-button"
                ref={languageButtonRef}
                aria-haspopup="dialog"
                aria-expanded={languageOpen}
                aria-controls="navbar-language-popover"
                aria-label={t("preferences.languageToggle")}
                title={t("preferences.languageToggle")}
                onClick={() => setLanguageOpen((open) => !open)}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z" />
                </svg>
              </button>

              {languageOpen && (
                <div
                  id="navbar-language-popover"
                  className="navbar-language-popover"
                  ref={languagePanelRef}
                  role="dialog"
                  aria-labelledby="navbar-language-title"
                >
                  <p id="navbar-language-title" className="navbar-language-title">
                    {t("preferences.selectLanguage")}
                  </p>
                  <div className="navbar-language-list" role="group" aria-label={t("preferences.language")}>
                    {LANGUAGE_OPTIONS.map(([code, label]) => (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={language === code}
                        className={language === code ? "is-active" : ""}
                        onClick={() => {
                          setLanguage(code);
                          closeLanguage(true);
                        }}
                      >
                        <span>{label}</span>
                        <span className="navbar-language-check" aria-hidden="true">
                          {language === code ? "✓" : ""}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {!isLoading && user?.role === "student" && sparksBalance !== null && (
            <Link
              to="/rewards"
              className="navbar-sparks-chip"
              aria-label={`${sparksBalance} ${t("rewards.diamonds")}`}
              title={t("rewards.spendable")}
            >
              <span aria-hidden="true">◆</span> {sparksBalance}
            </Link>
          )}

          {!isLoading && user ? (
            <Link
              to="/dashboard"
              className={`navbar-user-pill ${isDashboard ? "is-active" : ""}`}
            >
              <AvatarBadge user={user} size="sm" />
              <span>{t("nav.dashboard")}</span>
            </Link>
          ) : (
            <>
              <Link to={loginLink} className="login-link">
                {t("nav.login")}
              </Link>
              <Link className="btn btn-primary navbar-cta" to={registerLink}>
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
            onClick={() => {
              setLanguageOpen(false);
              setPreferencesOpen((open) => !open);
            }}
          >
            <span aria-hidden="true">☰</span>
          </button>
        </div>
      </div>

      {preferencesOpen && createPortal(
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
              <Link to="/leaderboard" onClick={closePreferences}>{t("nav.leaderboard")}</Link>
              <Link to="/how-sparks-work" onClick={closePreferences}>{t("nav.howSparks")}</Link>
              {user && (
                <Link to="/rewards" onClick={closePreferences}>{t("nav.rewardsStore")}</Link>
              )}
              <Link to="/about" onClick={closePreferences}>{t("nav.about")}</Link>
              {!isLoading && user ? (
                <Link to="/dashboard" onClick={closePreferences}>
                  {t("nav.myDashboard")} ({user.name})
                </Link>
              ) : (
                <>
                  <Link to={loginLink} onClick={closePreferences}>{t("nav.login")}</Link>
                  <Link to={registerLink} onClick={closePreferences}>{t("nav.register")}</Link>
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
                {LANGUAGE_OPTIONS.map(([code, label]) => (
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
        </>,
        document.body,
      )}
    </header>
  );
}

export default Navbar;
