import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState(token ? "" : "Parolni tiklash havolasi topilmadi.");

  async function handleSubmit(event) {
    event.preventDefault();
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
      await resetPassword(token, password);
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
        <Link className="auth-brand" to="/" aria-label="EduFlow bosh sahifasi">
          eduflow<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="reset-title">Yangi parol yarating</h1>
        <p className="auth-description">
          {isComplete
            ? "Parolingiz o‘zgartirildi. Yangi parolingiz bilan tizimga kiring."
            : "Kamida 8 ta belgidan iborat parol yarating."}
        </p>

        {isComplete ? (
          <p className="auth-feedback success" role="status">
            Parol tiklandi. <Link className="auth-link" to="/login">Kirish</Link>
          </p>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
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
              disabled={isSubmitting || !token}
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
              disabled={isSubmitting || !token}
              required
            />
            {error && <p className="auth-feedback" role="alert">{error}</p>}
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting || !token}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? "Parol yangilanmoqda..." : "Parolni tiklash"}
            </Button>
          </form>
        )}
        {!isComplete && (
          <p className="auth-footer">
            <Link className="auth-link" to="/forgot-password">Yangi tiklash havolasini so‘rash</Link>
          </p>
        )}
      </section>
    </main>
  );
}
