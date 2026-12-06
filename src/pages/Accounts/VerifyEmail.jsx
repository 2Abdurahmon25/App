
import { useState, useEffect } from "react";
import Button from "../../components/Button";
import "./VerifyEmail.css";

const apiBaseUrl = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

export default function VerifyEmail() {
  const [email, setEmail] = useState(
    () => sessionStorage.getItem("verificationEmail") || ""
  );

  const [code, setCode] = useState("");
  const [feedback, setFeedback] = useState({
    type: "",
    message: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = window.setTimeout(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function handleCodeChange(event) {
    setCode(event.target.value.replace(/\D/g, "").slice(0, 6));

    setFeedback({
      type: "",
      message: "",
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setFeedback({
        type: "error",
        message: "Iltimos, to'g'ri email manzilini kiriting.",
      });
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      setFeedback({
        type: "error",
        message: "6 xonali tasdiqlash kodini kiriting.",
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ type: "", message: "" });

    try {
      const response = await fetch(`${apiBaseUrl}/auth/verify-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizedEmail,
          code,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: data.message || "Email tasdiqlanmadi.",
        });
        return;
      }

      setIsVerified(true);
      sessionStorage.removeItem("verificationEmail");

      setFeedback({
        type: "success",
        message: data.message || "Email muvaffaqiyatli tasdiqlandi!",
      });

    } catch (error) {
      console.error("Verification error:", error);

      setFeedback({
        type: "error",
        message: "Serverga ulanib bo'lmadi. Qayta urinib ko'ring.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    const normalizedEmail = email.trim().toLowerCase();

    if (
      isResending ||
      isSubmitting ||
      cooldown > 0 ||
      !normalizedEmail
    ) {
      return;
    }

    setIsResending(true);
    setFeedback({ type: "", message: "" });

    try {
      const response = await fetch(
        `${apiBaseUrl}/auth/resend-verification`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: normalizedEmail,
          }),
        }
      );

      const data = await response.json();

      setFeedback({
        type: response.ok ? "success" : "error",
        message: data.message || "So'rov bajarilmadi.",
      });

      if (response.ok) {
        setCooldown(60);
        setCode("");
      }

    } catch (error) {
      console.error("Resend error:", error);

      setFeedback({
        type: "error",
        message: "Serverga ulanib bo'lmadi. Qayta urinib ko'ring.",
      });
    } finally {
      setIsResending(false);
    }
  }

  return (
    <main className="verify-page">
      <section className="verify-card" aria-labelledby="verify-title">

        <div className="verify-icon" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none">
            <rect
              x="6"
              y="11"
              width="36"
              height="26"
              rx="6"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <path
              d="m8 15 16 12 16-12"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="37" cy="35" r="8" fill="#fff" />
            <path
              d="m33.5 35 2.3 2.3 4.7-5"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <p className="verify-eyebrow">
          XAVFSIZLIK VA TASDIQLASH
        </p>

        <h1 id="verify-title">
          {isVerified
            ? "Email tasdiqlandi!"
            : "Emailingizni tasdiqlang"}
        </h1>

        <p className="verify-description">
          {isVerified
            ? "Akkauntingiz muvaffaqiyatli tasdiqlandi. Endi tizimga kirishingiz mumkin."
            : "Akkauntingizni himoyalash uchun 6 xonali tasdiqlash kodini kiriting. Kod kelmagan bo'lsa, qayta yuborishingiz mumkin."}
        </p>

        {isVerified ? (
          <div className="verify-complete">
            <p className="verify-feedback verify-success" role="status">
              {feedback.message}
            </p>

            <a className="verify-login-link" href="/login">
              Kirish sahifasiga o'tish
            </a>
          </div>
        ) : (
          <>
            <form className="verify-form" onSubmit={handleSubmit}>
              <label htmlFor="verification-email">
                Elektron pochta manzili
              </label>

              <input
                id="verification-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="ali@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setFeedback({ type: "", message: "" });
                }}
                required
              />

              <label htmlFor="verification-code">
                Tasdiqlash kodi
              </label>

              <input
                id="verification-code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={handleCodeChange}
                aria-describedby="code-hint"
                required
              />

              <span id="code-hint" className="verify-hint">
                6 xonali kodni kiriting
              </span>

              {feedback.message && (
                <p
                  className={`verify-feedback ${
                    feedback.type === "success"
                      ? "verify-success"
                      : ""
                  }`}
                  role={feedback.type === "error" ? "alert" : "status"}
                >
                  {feedback.message}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                disabled={
                  code.length !== 6 ||
                  isSubmitting ||
                  isResending
                }
                aria-busy={isSubmitting}
              >
                {isSubmitting
                  ? "Tasdiqlanmoqda..."
                  : "Emailni tasdiqlash →"}
              </Button>
            </form>

            <button
              className="verify-resend"
              type="button"
              onClick={handleResend}
              disabled={
                !email.trim() ||
                isSubmitting ||
                isResending ||
                cooldown > 0
              }
            >
              {isResending
                ? "Kod yuborilmoqda..."
                : cooldown > 0
                  ? `Qayta yuborish (${cooldown}s)`
                  : "Kodni qayta yuborish"}
            </button>

            <div className="verify-divider" />

            <p className="verify-footer">
              Boshqa email bilan ro'yxatdan o'tmoqchimisiz?{" "}
              <a href="/create-account">Qaytish</a>
            </p>

            <a className="verify-login-link" href="/login">
              Kirish sahifasiga o'tish
            </a>
          </>
        )}

      </section>
    </main>
  );
}
