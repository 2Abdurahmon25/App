import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import usePreferences from "../../context/usePreferences.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const { t } = usePreferences();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  async function handleSubmit(event) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!emailPattern.test(normalizedEmail)) {
      setFeedback({ type: "error", message: t("auth.invalidEmail") });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ type: "", message: "" });
    try {
      const result = await forgotPassword(normalizedEmail);
      sessionStorage.setItem("passwordResetEmail", normalizedEmail);
      setFeedback({
        type: "success",
        message: result.message || t("auth.resetRequestGeneric"),
      });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || t("auth.resetRequestFailed") });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="forgot-title">
        <Link className="auth-brand" to="/" aria-label={t("sidebar.home")}>
          Academia<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="forgot-title">{t("auth.forgotTitle")}</h1>
        <p className="auth-description">
          {t("auth.forgotDescription")}
        </p>
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="forgot-email">{t("auth.email")}</label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setFeedback({ type: "", message: "" });
            }}
            disabled={isSubmitting}
            required
          />
          {feedback.message && (
            <p className={`auth-feedback ${feedback.type === "success" ? "success" : ""}`} role={feedback.type === "error" ? "alert" : "status"}>
              {feedback.message}
            </p>
          )}
          <Button type="submit" variant="primary" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? t("auth.sending") : t("auth.sendResetCode")}
          </Button>
        </form>
        {feedback.type === "success" && (
          <p className="auth-footer">
            <Link className="auth-link" to="/reset-password">{t("auth.resetContinue")}</Link>
          </p>
        )}
        <p className="auth-footer">
          <Link className="auth-link" to="/login">{t("auth.forgotBack")}</Link>
        </p>
      </section>
    </div>
  );
}
