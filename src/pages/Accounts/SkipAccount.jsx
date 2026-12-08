import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SkipAccount() {
  const { quickAccount } = useAuth();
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
    setName(role === "teacher" ? "Test O‘qituvchi" : "Test O‘quvchi");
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
      setError("Ism, to‘g‘ri elektron pochta manzili va kamida 8 ta belgidan iborat parol kiriting.");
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
      navigate(returnTo?.startsWith("/") ? returnTo : "/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Test hisobini yaratib bo‘lmadi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="skip-account-title">
        <h1 id="skip-account-title">Tezkor test hisobi</h1>
        <p className="auth-description">
          Ilovani sinash uchun elektron pochtani tasdiqlamasdan darhol hisob yarating va tizimga kiring.
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="skip-name">Ismingiz</label>
          <input
            id="skip-name"
            name="name"
            type="text"
            placeholder="Masalan, Test O‘quvchi"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
            disabled={isSubmitting}
            required
          />

          <label htmlFor="skip-email">Elektron pochta manzili</label>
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

          <label htmlFor="skip-password">Parol</label>
          <input
            id="skip-password"
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder="Kamida 8 ta belgi"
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
            {showPassword ? "Parolni yashirish" : "Parolni ko‘rsatish"}
          </button>

          <label htmlFor="skip-role">Hisob turi</label>
          <select
            id="skip-role"
            name="role"
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setError("");
            }}
            disabled={isSubmitting}
            style={{
              width: "100%",
              minHeight: "48px",
              marginBottom: "18px",
              padding: "12px 14px",
              border: "1px solid #dce5de",
              borderRadius: "10px",
              background: "#fbfdfb",
              color: "#173e2e",
              fontSize: "14px",
            }}
          >
            <option value="student">O‘quvchi (kurslarga yozilish uchun)</option>
            <option value="teacher">O‘qituvchi (kurs yaratish uchun)</option>
          </select>

          <div className="auth-inline-options">
            <button
              type="button"
              className="auth-link"
              onClick={fillSampleData}
              disabled={isSubmitting}
              style={{ border: 0, background: "transparent", padding: 0, cursor: "pointer" }}
            >
              Namuna ma’lumotlarni to‘ldirish
            </button>
          </div>

          {error && <p className="auth-feedback" role="alert">{error}</p>}

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? "Kirilmoqda..." : "Tasdiqlashsiz kirish →"}
          </Button>
        </form>

        <p className="auth-footer">
          Oddiy ro‘yxatdan o‘tishga qaytish:{" "}
          <Link className="auth-link" to="/create-account">Hisob yaratish</Link>
        </p>
      </section>
    </main>
  );
}
