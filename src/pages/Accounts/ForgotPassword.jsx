import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  async function handleSubmit(event) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!emailPattern.test(normalizedEmail)) {
      setFeedback({ type: "error", message: "To‘g‘ri elektron pochta manzilini kiriting." });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ type: "", message: "" });
    try {
      const result = await forgotPassword(normalizedEmail);
      sessionStorage.setItem("passwordResetEmail", normalizedEmail);
      setFeedback({
        type: "success",
        message: result.message || "Agar bu manzil hisobga tegishli bo‘lsa, parolni tiklash kodi yuboriladi.",
      });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "So‘rovni bajarib bo‘lmadi." });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="forgot-title">
        <Link className="auth-brand" to="/" aria-label="Edu bosh sahifasi">
          edu<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="forgot-title">Parolingizni unutdingizmi?</h1>
        <p className="auth-description">
          Hisobingizga ulangan elektron pochta manzilini kiriting. Agar tasdiqlangan hisob mavjud bo‘lsa, 6 xonali tiklash kodini yuboramiz.
        </p>
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="forgot-email">Elektron pochta manzili</label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="siz@example.com"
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
            {isSubmitting ? "Yuborilmoqda..." : "Tiklash kodini yuborish"}
          </Button>
        </form>
        {feedback.type === "success" && (
          <p className="auth-footer">
            <Link className="auth-link" to="/reset-password">Kodni kiritib davom etish</Link>
          </p>
        )}
        <p className="auth-footer">
          <Link className="auth-link" to="/login">Kirish sahifasiga qaytish</Link>
        </p>
      </section>
    </main>
  );
}
