import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import usePreferences from "../../context/usePreferences.js";
import { appendNextParam, getNextRedirect, getSafeRedirect } from "../../utils/redirect.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { login, sessionError } = useAuth();
  const { t } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const stateFromPath = location.state?.from
    ? `${location.state.from.pathname || ""}${location.state.from.search || ""}${location.state.from.hash || ""}`
    : "";
  const preservedNext = getNextRedirect(searchParams, "") || getSafeRedirect(stateFromPath, "");
  const redirectTarget = preservedNext || "/dashboard";
  const [email, setEmail] = useState(() => location.state?.email || "");
  const [password, setPassword] = useState("");
  const signupRole =
    location.state?.role === "student" || location.state?.role === "teacher"
      ? location.state.role
      : "";
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!emailPattern.test(normalizedEmail) || !password) {
      setError(t("auth.invalidEmailPassword"));
      return;
    }

    setIsSubmitting(true);
    setError("");
    setNeedsVerification(false);

    try {
      await login({
        email: normalizedEmail,
        password,
        rememberMe,
      });
      navigate(redirectTarget, { replace: true });
    } catch (requestError) {
      setError(requestError.message || t("auth.loginFailed"));
      const emailNeedsVerification = requestError.code === "EMAIL_NOT_VERIFIED";
      setNeedsVerification(emailNeedsVerification);
      if (emailNeedsVerification) {
        sessionStorage.setItem("verificationEmail", normalizedEmail);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <Link className="auth-brand" to="/" aria-label={t("auth.homeLabel")}>
          Academia<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="login-title">{t("auth.welcome")}</h1>
        <p className="auth-description">
          {t("auth.continueLearning")}
        </p>
        {sessionError && (
          <p className="auth-feedback" role="status">{sessionError}</p>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="login-email">{t("auth.email")}</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
              setNeedsVerification(false);
            }}
            disabled={isSubmitting}
            required
          />

          <label htmlFor="login-password">{t("auth.password")}</label>
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder={t("auth.passwordPlaceholder")}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
              setNeedsVerification(false);
            }}
            disabled={isSubmitting}
            required
          />

          <button
            className="auth-show-password"
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-pressed={showPassword}
          >
            {showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
          </button>

          <div className="auth-inline-options">
            <label className="auth-checkbox">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                disabled={isSubmitting}
              />
              {t("auth.rememberMe")}
            </label>
            <Link className="auth-link" to="/forgot-password">
              {t("auth.forgotPassword")}
            </Link>
          </div>

          {error && <p className="auth-feedback error" role="alert">{error}</p>}
          {needsVerification && (
            <Link
              className="auth-link auth-verification-link"
              to={appendNextParam("/verify-email", preservedNext)}
              state={{ email: email.trim().toLowerCase(), role: signupRole, next: preservedNext || undefined }}
            >
              {t("auth.verifyResendLink")}
            </Link>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? t("auth.signingIn") : t("auth.signIn")}
          </Button>
        </form>

        <p className="auth-footer">
          {t("auth.newHere")}{" "}
          <Link className="auth-link" to={appendNextParam("/create-account", preservedNext)} state={{ role: signupRole || undefined, next: preservedNext || undefined }}>
            {t("auth.createAccount")}
          </Link>
        </p>
        {import.meta.env.DEV && (
          <p className="auth-footer">
            <Link className="auth-link" to="/skip-account" state={preservedNext ? { ...location.state, next: preservedNext } : location.state}>
              {t("auth.testAccountLink")}
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}
