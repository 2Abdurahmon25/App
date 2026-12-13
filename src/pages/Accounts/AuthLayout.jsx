import { Outlet } from "react-router-dom";
import usePreferences from "../../context/usePreferences.js";
import AuthCourseShowcase from "./AuthCourseShowcase.jsx";
import "./AuthLayout.css";

export default function AuthLayout() {
  const { theme, setTheme, language, setLanguage, t } = usePreferences();

  return (
    <div className="auth-layout">
      <AuthCourseShowcase />
      <main className="auth-layout-content">
        <div className="auth-preferences-bar">
          <div className="auth-preference-group" role="group" aria-label={t("preferences.appearance")}>
            {["light", "dark"].map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={theme === mode}
                className={theme === mode ? "is-active" : ""}
                onClick={() => setTheme(mode)}
              >
                {t(`preferences.${mode}`)}
              </button>
            ))}
          </div>
          <div className="auth-preference-group auth-language-group" role="group" aria-label={t("preferences.language")}>
            {["uz", "ru", "en"].map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={language === code}
                className={language === code ? "is-active" : ""}
                onClick={() => setLanguage(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="auth-layout-outlet">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
