
import { useState } from "react";
import Button from "../../components/Button";

const apiBaseUrl = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Signup() {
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
        message: "Iltimos, barcha maydonlarni to'ldiring.",
      });
      return;
    }

    if (!emailPattern.test(email)) {
      setFeedback({
        type: "error",
        message: "Iltimos, to'g'ri email manzilini kiriting.",
      });
      return;
    }

    if (form.password.length < 8) {
      setFeedback({
        type: "error",
        message: "Parol kamida 8 ta belgidan iborat bo'lishi kerak.",
      });
      return;
    }

    if (form.password !== form.confirmPassword) {
      setFeedback({
        type: "error",
        message: "Parollar mos kelmadi.",
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ type: "", message: "" });

    try {
      const response = await fetch(`${apiBaseUrl}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          password: form.password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: data.message || "Ro'yxatdan o'tish amalga oshmadi.",
        });
        return;
      }

      sessionStorage.setItem("verificationEmail", email);

      window.location.assign("/verify-email");

    } catch (error) {
      console.error("Registration error:", error);

      setFeedback({
        type: "error",
        message: "Serverga ulanib bo'lmadi. Qayta urinib ko'ring.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputStyle = {
    width: "100%",
    padding: "13px 15px",
    border: "1px solid #e2e5eb",
    borderRadius: "9px",
    fontSize: "14px",
    outline: "none",
    boxSizing: "border-box",
    backgroundColor: "#fafbfc",
    color: "#20242c",
  };

  const labelStyle = {
    display: "block",
    fontSize: "15px",
    fontWeight: "600",
    color: "#343a46",
    marginBottom: "6px",
  };

  const fieldStyle = {
    marginBottom: "19px",
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#f5f7fb",
        padding: "35px 20px",
        fontFamily: "Inter, Arial, sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "440px",
          backgroundColor: "#fff",
          padding: "42px",
          borderRadius: "18px",
          boxShadow: "0 20px 45px rgba(0,0,0,0.10)",
          border: "1px solid #eef0f4",
          boxSizing: "border-box",
        }}
      >
        <h1
          style={{
            fontSize: "27px",
            fontWeight: "750",
            color: "#171c28",
            margin: "0 0 25px",
            letterSpacing: "-0.8px",
          }}
        >
          Akkaunt yarating
        </h1>

        <form onSubmit={handleSubmit} noValidate>
          <div style={fieldStyle}>
            <label htmlFor="signup-name" style={labelStyle}>
              To'liq nomingizni kiriting
            </label>

            <input
              style={inputStyle}
              id="signup-name"
              name="name"
              type="text"
              placeholder="Ismingiz"
              value={form.name}
              onChange={handleChange}
              autoComplete="name"
              disabled={isSubmitting}
            />
          </div>

          <div style={fieldStyle}>
            <label htmlFor="signup-email" style={labelStyle}>
              Elektron pochta manzili
            </label>

            <input
              style={inputStyle}
              id="signup-email"
              name="email"
              type="email"
              placeholder="ali@example.com"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
              disabled={isSubmitting}
            />
          </div>

          <div style={fieldStyle}>
            <label htmlFor="signup-password" style={labelStyle}>
              Parol
            </label>

            <input
              style={inputStyle}
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="Parol yarating"
              value={form.password}
              onChange={handleChange}
              autoComplete="new-password"
              disabled={isSubmitting}
            />
          </div>

          <div style={fieldStyle}>
            <label htmlFor="signup-confirm" style={labelStyle}>
              Parolni tasdiqlang
            </label>

            <input
              style={inputStyle}
              id="signup-confirm"
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              placeholder="Parolni qayta kiriting"
              value={form.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
              disabled={isSubmitting}
            />
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "9px",
              fontSize: "13px",
              color: "#626b7a",
              marginBottom: "23px",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(e) => setShowPassword(e.target.checked)}
              disabled={isSubmitting}
            />
            Parollarni ko'rsatish
          </label>

          {feedback.message && (
            <p
              role="alert"
              style={{
                color: "#b42318",
                fontSize: "13px",
                marginBottom: "16px",
              }}
            >
              {feedback.message}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            style={{
              width: "100%",
              padding: "14px",
              fontSize: "14px",
              borderRadius: "9px",
              opacity: isSubmitting ? 0.7 : 1,
            }}
          >
            {isSubmitting
              ? "Akkaunt yaratilmoqda..."
              : "Akkaunt yaratish →"}
          </Button>
        </form>

        <p
          style={{
            textAlign: "center",
            fontSize: "13px",
            color: "#89909e",
            marginTop: "27px",
          }}
        >
          Akkauntingiz bormi?{" "}
          <a href="/login" style={{ color: "#2563eb" }}>
            Kirish
          </a>
        </p>
      </div>
    </div>
  );
}
