import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";

export default function ResetPassword() {
  const { resetPassword } = useAuth();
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
      setError("To‘g‘ri elektron pochta manzilini kiriting.");
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Elektron pochtangizga yuborilgan 6 xonali kodni kiriting.");
      return;
    }
    if (password.length < 8) {
      setError("Parol kamida 8 ta belgidan iborat bo‘lishi kerak.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Parollar bir-biriga mos kelmadi.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await resetPassword(normalizedEmail, code.trim(), password);
      sessionStorage.removeItem("passwordResetEmail");
      setIsComplete(true);
    } catch (requestError) {
      setError(requestError.message || "Parolni tiklab bo‘lmadi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="reset-title">
        <Link className="auth-brand" to="/" aria-label="Edu bosh sahifasi">
          edu<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="reset-title">Yangi parol yarating</h1>
        <p className="auth-description">
          {isComplete
            ? "Parolingiz o‘zgartirildi. Yangi parolingiz bilan tizimga kiring."
            : "Elektron pochtangizga yuborilgan 6 xonali kodni kiriting va yangi parol yarating."}
        </p>

        {isComplete ? (
          <p className="auth-feedback success" role="status">
            Parol tiklandi. <Link className="auth-link" to="/login">Kirish</Link>
          </p>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <label htmlFor="reset-email">Elektron pochta manzili</label>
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
            <label htmlFor="reset-code">Tiklash kodi</label>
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
            <label htmlFor="reset-password">Yangi parol</label>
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
            <label htmlFor="reset-confirm-password">Yangi parolni tasdiqlang</label>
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
              {isSubmitting ? "Parol yangilanmoqda..." : "Parolni tiklash"}
            </Button>
          </form>
        )}
        {!isComplete && (
          <p className="auth-footer">
            <Link className="auth-link" to="/forgot-password">Yangi tiklash kodi so‘rash</Link>
          </p>
        )}
      </section>
    </main>
  );
}
