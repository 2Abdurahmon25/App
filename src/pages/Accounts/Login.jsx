import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { login, sessionError } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
      setError("To‘g‘ri elektron pochta manzili va parolingizni kiriting.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setNeedsVerification(false);

    try {
      await login({ email: normalizedEmail, password, rememberMe });
      const returnTo = location.state?.from?.pathname;
      const search = location.state?.from?.search || "";
      const hash = location.state?.from?.hash || "";
      navigate(
        returnTo?.startsWith("/") ? `${returnTo}${search}${hash}` : "/dashboard",
        { replace: true },
      );
    } catch (requestError) {
      setError(requestError.message || "Tizimga kirib bo‘lmadi.");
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
        <Link className="auth-brand" to="/" aria-label="Edu bosh sahifasi">
          edu<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="login-title">Xush kelibsiz</h1>
        <p className="auth-description">
          Ta’lim yo‘lingizni davom ettirish uchun tizimga kiring.
        </p>
        {sessionError && (
          <p className="auth-feedback" role="status">{sessionError}</p>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="login-email">Elektron pochta manzili</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="siz@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
              setNeedsVerification(false);
            }}
            disabled={isSubmitting}
            required
          />

          <label htmlFor="login-password">Parol</label>
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Parolingizni kiriting"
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
            {showPassword ? "Parolni yashirish" : "Parolni ko‘rsatish"}
          </button>

          <div className="auth-inline-options">
            <label className="auth-checkbox">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                disabled={isSubmitting}
              />
              Meni eslab qol
            </label>
            <Link className="auth-link" to="/forgot-password">
              Parolni unutdingizmi?
            </Link>
          </div>

          {error && <p className="auth-feedback" role="alert">{error}</p>}

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? "Tizimga kirilmoqda..." : "Kirish"}
          </Button>
        </form>

        <p className="auth-footer">
          Edu’da yangimisiz?{" "}
          <Link className="auth-link" to="/create-account">Hisob yarating</Link>
        </p>
        {import.meta.env.MODE !== "production" && (
          <p className="auth-footer">
            <Link className="auth-link" to="/skip-account" state={location.state}>
              Hisob yaratishni o‘tkazib yuborish (Test)
            </Link>
          </p>
        )}
        {needsVerification && (
          <p className="auth-footer">
            <Link className="auth-link" to="/verify-email">
              Tasdiqlash xatini qayta yuborish
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}
