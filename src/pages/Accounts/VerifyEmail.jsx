import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import usePreferences from "../../context/usePreferences.js";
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
  const { t } = usePreferences();
  const translationRef = useRef(t);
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
          ? t("auth.verifyEmailFailed")
          : t("auth.verifyLinkMissing")
  );
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    translationRef.current = t;
  }, [t]);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;

    verifyEmail(token)
      .then((result) => {
        if (!active) return;
        setState("success");
        setMessage(result.message || translationRef.current("auth.emailConfirmed"));
        sessionStorage.removeItem("verificationEmail");
      })
      .catch((error) => {
        if (!active) return;
        setState("failure");
        setMessage(error.message || translationRef.current("auth.invalidVerifyLink"));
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
      setMessage(t("auth.invalidEmail"));
      return;
    }

    setIsResending(true);
    try {
      const result = await resendVerification(normalizedEmail);
      setState("sent");
      setMessage(result.message || t("auth.resendGeneric"));
      setCooldown(60);
    } catch (error) {
      setState("failure");
      setMessage(error.message || t("auth.resendFailed"));
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className="verify-page">
      <section className="verify-card" aria-labelledby="verify-title">
        <Link className="auth-brand" to="/" aria-label={t("sidebar.home")}>
          edu<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="verify-title">
          {state === "success" ? t("auth.verifySuccessTitle") : t("auth.verifyTitle")}
        </h1>
        <p className="verify-description">
          {state === "loading"
            ? t("auth.verifyLoading")
            : state === "success"
              ? t("auth.verifySuccess")
              : t("auth.verifyDescription")}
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
            <label htmlFor="verification-email">{t("auth.email")}</label>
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
                ? t("auth.requestingEmail")
                : cooldown > 0
                  ? `${t("auth.retryIn")}${cooldown} ${t("auth.seconds")}`
                  : t("auth.resendVerification")}
            </Button>
          </form>
        )}

        <p className="auth-footer">
          <Link className="auth-link" to={state === "success" ? "/login" : "/create-account"}>
            {state === "success" ? t("auth.continueToSignIn") : t("auth.backToSignup")}
          </Link>
        </p>
      </section>
    </div>
  );
}
