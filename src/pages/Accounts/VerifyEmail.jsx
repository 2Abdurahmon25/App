import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";
import "./VerifyEmail.css";

export default function VerifyEmail() {
  const [email, setEmail] = useState(
    () => sessionStorage.getItem("verificationEmail") || ""
  );
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const { verifyEmail, resendVerification } = useAuth();
  const registrationEmailSent = location.state?.emailSent === true;
  const registrationEmailFailed = location.state?.emailSent === false;
  const [state, setState] = useState(
    token ? "loading" : registrationEmailSent ? "sent" : "failure"
  );
  const [message, setMessage] = useState(
    token
      ? ""
      : typeof location.state?.emailMessage === "string"
        ? location.state.emailMessage
        : registrationEmailFailed
          ? "Tasdiqlash xatini yuborib bo‘lmadi. Quyida qayta so‘rashingiz mumkin."
          : "Tasdiqlash havolasi yo‘q. Yangi havola so‘rash uchun elektron pochta manzilingizni kiriting."
  );
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;

    verifyEmail(token)
      .then((result) => {
        if (!active) return;
        setState("success");
        setMessage(result.message || "Elektron pochta manzilingiz tasdiqlandi.");
        sessionStorage.removeItem("verificationEmail");
      })
      .catch((error) => {
        if (!active) return;
        setState("failure");
        setMessage(error.message || "Tasdiqlash havolasi noto‘g‘ri yoki uning muddati tugagan.");
      });

    return () => {
      active = false;
    };
  }, [token, verifyEmail]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleResend(event) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (isResending || cooldown > 0 || !normalizedEmail) return;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setState("failure");
      setMessage("To‘g‘ri elektron pochta manzilini kiriting.");
      return;
    }

    setIsResending(true);
    try {
      const result = await resendVerification(normalizedEmail);
      setState("sent");
      setMessage(result.message || "Agar tasdiqlanmagan hisob mavjud bo‘lsa, tasdiqlash xati yuboriladi.");
      setCooldown(60);
    } catch (error) {
      setState("failure");
      setMessage(error.message || "Tasdiqlash xatini yuborish so‘rovini bajarib bo‘lmadi.");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className="verify-page">
      <section className="verify-card" aria-labelledby="verify-title">
        <Link className="auth-brand" to="/" aria-label="Edu bosh sahifasi">
          edu<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="verify-title">
          {state === "success" ? "Elektron pochta tasdiqlandi" : "Elektron pochtangizni tasdiqlang"}
        </h1>
        <p className="verify-description">
          {state === "loading"
            ? "Tasdiqlash havolasi tekshirilmoqda..."
            : state === "success"
              ? "Hisobingiz tayyor. Davom etish uchun tizimga kiring."
              : "Xatingizdagi havoladan foydalaning yoki quyida yangi tasdiqlash xatini so‘rang."}
        </p>

        {message && (
          <p
            className={`auth-feedback ${state === "success" || state === "sent" ? "success" : ""}`}
            role={state === "failure" ? "alert" : "status"}
          >
            {message}
          </p>
        )}

        {state !== "success" && state !== "loading" && (
          <form className="auth-form" onSubmit={handleResend}>
            <label htmlFor="verification-email">Elektron pochta manzili</label>
            <input
              id="verification-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="siz@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isResending || cooldown > 0}
              required
            />
            <Button
              type="submit"
              variant="primary"
              disabled={isResending || cooldown > 0 || !email.trim()}
              aria-busy={isResending}
            >
              {isResending
                ? "Xat so‘ralmoqda..."
                : cooldown > 0
                  ? `${cooldown} soniyadan so‘ng qayta urinib ko‘ring`
                  : "Tasdiqlash xatini qayta yuborish"}
            </Button>
          </form>
        )}

        <p className="auth-footer">
          <Link className="auth-link" to={state === "success" ? "/login" : "/create-account"}>
            {state === "success" ? "Kirish sahifasiga o‘tish" : "Ro‘yxatdan o‘tishga qaytish"}
          </Link>
        </p>
      </section>
    </div>
  );
}
