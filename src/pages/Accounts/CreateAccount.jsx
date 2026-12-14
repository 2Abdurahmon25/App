import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import usePreferences from "../../context/usePreferences.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Signup() {
  const { register } = useAuth();
  const { t } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedRole = location.state?.role;
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: requestedRole === "teacher" ? "teacher" : "student",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({
    type: "",
    message: "",
  });

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    setFeedback({ type: "", message: "" });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();

    if (!name || !email || !form.password || !form.confirmPassword) {
      setFeedback({
        type: "error",
        message: t("auth.allFieldsRequired"),
      });
      return;
    }

    if (!emailPattern.test(email)) {
      setFeedback({
        type: "error",
        message: t("auth.invalidEmail"),
      });
      return;
    }

    if (form.password.length < 8) {
      setFeedback({
        type: "error",
        message: t("auth.passwordTooShort"),
      });
      return;
    }

    if (new TextEncoder().encode(form.password).length > 72) {
      setFeedback({
        type: "error",
        message: t("auth.passwordTooLong"),
      });
      return;
    }

    if (form.password !== form.confirmPassword) {
      setFeedback({
        type: "error",
        message: t("auth.passwordMismatch"),
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ type: "", message: "" });

    try {
      const result = await register({
        name,
        email,
        password: form.password,
        role: form.role,
      });
      sessionStorage.setItem("verificationEmail", email);
      sessionStorage.setItem("verificationRole", form.role);
      navigate("/verify-email", {
        replace: true,
        state: {
          emailSent: result?.emailSent,
          email,
          role: form.role,
        },
      });
    } catch (requestError) {
      setFeedback({
        type: "error",
        message: requestError.message || t("auth.registrationFailed"),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="signup-title">
        <Link className="auth-brand" to="/" aria-label={t("auth.homeLabel")}>
          edu<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="signup-title">{t("auth.createAccount")}</h1>
        <p className="auth-description">
          {t("auth.learningStart")}
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="signup-role">{t("auth.accountType")}</label>
          <select
            id="signup-role"
            name="role"
            value={form.role}
            onChange={handleChange}
            disabled={isSubmitting}
          >
            <option value="student">{t("auth.studentRole")}</option>
            <option value="teacher">{t("auth.teacherRole")}</option>
          </select>

          <label htmlFor="signup-name">{t("auth.fullName")}</label>
          <input
            id="signup-name"
            name="name"
            type="text"
            placeholder={t("auth.fullName")}
            value={form.name}
            onChange={handleChange}
            autoComplete="name"
            maxLength={80}
            disabled={isSubmitting}
          />

          <label htmlFor="signup-email">{t("auth.email")}</label>
          <input
            id="signup-email"
            name="email"
            type="email"
            placeholder={t("auth.emailPlaceholder")}
            value={form.email}
            onChange={handleChange}
            autoComplete="email"
            disabled={isSubmitting}
          />

          <label htmlFor="signup-password">{t("auth.password")}</label>
          <input
            id="signup-password"
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder={t("auth.passwordPlaceholder")}
            value={form.password}
            onChange={handleChange}
            autoComplete="new-password"
            disabled={isSubmitting}
          />
          <small className="auth-hint">{t("auth.passwordHint")}</small>

          <label htmlFor="signup-confirm">{t("auth.confirmPassword")}</label>
          <input
            id="signup-confirm"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            placeholder={t("auth.confirmPasswordPlaceholder")}
            value={form.confirmPassword}
            onChange={handleChange}
            autoComplete="new-password"
            disabled={isSubmitting}
          />

          <div className="auth-inline-options">
            <label className="auth-checkbox">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                disabled={isSubmitting}
              />
              {t("auth.showPassword")}
            </label>
          </div>

          {feedback.message && (
            <p className={`auth-feedback ${feedback.type || "error"}`} role="alert">
              {feedback.message}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? t("auth.creatingAccount") : t("auth.createAccount")}
          </Button>
        </form>

        <p className="auth-footer">
          {t("auth.hasAccount")}{" "}
          <Link className="auth-link" to="/login" state={{ role: form.role }}>
            {t("auth.signIn")}
          </Link>
        </p>
        <p className="auth-footer">
          <Link className="auth-link" to="/skip-account">
            {t("auth.testAccountLink")}
          </Link>
        </p>
      </section>
    </div>
  );
}
