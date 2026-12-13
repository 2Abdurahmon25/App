import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import usePreferences from "../../context/usePreferences.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SkipAccount() {
  const { quickAccount } = useAuth();
  const { t } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  function fillSampleData() {
    const stamp = Date.now().toString().slice(-5);
    setName(role === "teacher" ? t("auth.testTeacherName") : t("auth.testStudentName"));
    setEmail(`${role}.${stamp}@example.com`);
    setPassword("TestPass123!");
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!trimmedName || !emailPattern.test(normalizedEmail) || password.length < 8) {
      setError(t("auth.quickAccountInvalid"));
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      await quickAccount({
        name: trimmedName,
        email: normalizedEmail,
        password,
        role,
      });
      const returnTo = location.state?.from?.pathname;
      const search = location.state?.from?.search || "";
      const hash = location.state?.from?.hash || "";
      navigate(
        returnTo?.startsWith("/") ? `${returnTo}${search}${hash}` : "/dashboard",
        { replace: true },
      );
    } catch (requestError) {
      setError(requestError.message || t("auth.quickAccountFailed"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="skip-account-title">
        <Link className="auth-brand" to="/" aria-label={t("auth.homeLabel")}>
          edu<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="skip-account-title">{t("auth.quickAccountTitle")}</h1>
        <p className="auth-description">
          {t("auth.quickAccountDescription")}
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="skip-name">{t("auth.fullName")}</label>
          <input
            id="skip-name"
            name="name"
            type="text"
            placeholder={t("auth.quickNamePlaceholder")}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
            disabled={isSubmitting}
            required
          />

          <label htmlFor="skip-email">{t("auth.email")}</label>
          <input
            id="skip-email"
            name="email"
            type="email"
            placeholder="test@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
            }}
            disabled={isSubmitting}
            required
          />

          <label htmlFor="skip-password">{t("auth.password")}</label>
          <input
            id="skip-password"
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder={t("auth.passwordHint")}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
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

          <label htmlFor="skip-role">{t("auth.accountType")}</label>
          <select
            id="skip-role"
            name="role"
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setError("");
            }}
            disabled={isSubmitting}
          >
            <option value="student">{t("auth.studentRole")}</option>
            <option value="teacher">{t("auth.teacherRole")}</option>
          </select>

          <div className="auth-inline-options">
            <button
              type="button"
              className="auth-link auth-link-button"
              onClick={fillSampleData}
              disabled={isSubmitting}
            >
              {t("auth.fillSample")}
            </button>
          </div>

          {error && <p className="auth-feedback error" role="alert">{error}</p>}

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? t("auth.quickSigningIn") : t("auth.quickSignIn")}
          </Button>
        </form>

        <p className="auth-footer">
          {t("auth.returnToSignup")}{" "}
          <Link className="auth-link" to="/create-account">{t("auth.createAccount")}</Link>
        </p>
      </section>
    </div>
  );
}
