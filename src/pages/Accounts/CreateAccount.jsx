import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Signup() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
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
        message: "Iltimos, barcha maydonlarni to‘ldiring.",
      });
      return;
    }

    if (!emailPattern.test(email)) {
      setFeedback({
        type: "error",
        message: "Iltimos, to‘g‘ri elektron pochta manzilini kiriting.",
      });
      return;
    }

    if (form.password.length < 8) {
      setFeedback({
        type: "error",
        message: "Parol kamida 8 ta belgidan iborat bo‘lishi kerak.",
      });
      return;
    }

    if (form.password !== form.confirmPassword) {
      setFeedback({
        type: "error",
        message: "Parollar bir-biriga mos kelmadi.",
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ type: "", message: "" });

    try {
      const result = await register({ name, email, password: form.password });
      sessionStorage.setItem("verificationEmail", email);
      navigate("/verify-email", {
        replace: true,
        state: {
          emailSent: result?.emailSent,
          emailMessage: result?.message,
        },
      });
    } catch (requestError) {
      setFeedback({
        type: "error",
        message: requestError.message || "Hisob yaratib bo‘lmadi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="signup-title">
        <Link className="auth-brand" to="/" aria-label="Edu bosh sahifasi">
          edu<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="signup-title">Hisob yarating</h1>
        <p className="auth-description">
          O‘rganishni boshlash uchun ma’lumotlaringizni kiriting.
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="signup-name">To‘liq ismingiz</label>
          <input
            id="signup-name"
            name="name"
            type="text"
            placeholder="Ismingiz"
            value={form.name}
            onChange={handleChange}
            autoComplete="name"
            disabled={isSubmitting}
          />

          <label htmlFor="signup-email">Elektron pochta manzili</label>
          <input
            id="signup-email"
            name="email"
            type="email"
            placeholder="ali@example.com"
            value={form.email}
            onChange={handleChange}
            autoComplete="email"
            disabled={isSubmitting}
          />

          <label htmlFor="signup-password">Parol</label>
          <input
            id="signup-password"
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder="Kamida 8 ta belgi"
            value={form.password}
            onChange={handleChange}
            autoComplete="new-password"
            disabled={isSubmitting}
          />

          <label htmlFor="signup-confirm">Parolni tasdiqlang</label>
          <input
            id="signup-confirm"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            placeholder="Parolni qayta kiriting"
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
              Parollarni ko‘rsatish
            </label>
          </div>

          {feedback.message && (
            <p className="auth-feedback" role="alert">
              {feedback.message}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? "Hisob yaratilmoqda..." : "Hisob yaratish"}
          </Button>
        </form>

        <p className="auth-footer">
          Hisobingiz bormi?{" "}
          <Link className="auth-link" to="/login">
            Kirish
          </Link>
        </p>
        {import.meta.env.MODE !== "production" && (
          <p className="auth-footer">
            <Link className="auth-link" to="/skip-account">
              Hisob yaratishni o‘tkazib yuborish (Test)
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}
