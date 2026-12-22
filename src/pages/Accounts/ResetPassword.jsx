import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import usePreferences from "../../context/usePreferences.js";
import "./AuthPages.css";

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const { t } = usePreferences();
  const [email, setEmail] = useState(
    () => sessionStorage.getItem("passwordResetEmail") || "",
  );
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError(t("auth.invalidEmail"));
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setError(t("auth.resetCodeRequired"));
      return;
    }
    if (password.length < 8) {
      setError(t("auth.passwordTooShort"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await resetPassword(normalizedEmail, code.trim(), password);
      sessionStorage.removeItem("passwordResetEmail");
      setIsComplete(true);
    } catch (requestError) {
      setError(requestError.message || t("auth.resetFailed"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="reset-title">
        <Link className="auth-brand" to="/" aria-label={t("sidebar.home")}>
          Academia<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="reset-title">{t("auth.resetTitle")}</h1>
        <p className="auth-description">
          {isComplete
            ? t("auth.resetNewPassword")
            : t("auth.resetInstructions")}
        </p>

        {isComplete ? (
          <p className="auth-feedback success" role="status">
            {t("auth.resetComplete")} <Link className="auth-link" to="/login">{t("auth.signIn")}</Link>
          </p>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <label htmlFor="reset-email">{t("auth.email")}</label>
            <input
              id="reset-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
              disabled={isSubmitting}
              required
            />
            <label htmlFor="reset-code">{t("auth.sixDigitCode")}</label>
            <input
              id="reset-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
              disabled={isSubmitting}
              required
            />
            <label htmlFor="reset-password">{t("settings.newPassword")}</label>
            <input
              id="reset-password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
              disabled={isSubmitting}
              required
            />
            <label htmlFor="reset-confirm-password">{t("auth.confirmPassword")}</label>
            <input
              id="reset-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setError("");
              }}
              disabled={isSubmitting}
              required
            />
            {error && <p className="auth-feedback" role="alert">{error}</p>}
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? t("settings.updating") : t("auth.resetPassword")}
            </Button>
          </form>
        )}
        {!isComplete && (
          <p className="auth-footer">
            <Link className="auth-link" to="/forgot-password">{t("auth.requestNewCode")}</Link>
          </p>
        )}
      </section>
    </div>
  );
}
