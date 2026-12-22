import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import usePreferences from "../../context/usePreferences.js";
import { appendNextParam, getNextRedirect, getSafeRedirect } from "../../utils/redirect.js";
import "./AuthPages.css";
import "./VerifyEmail.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function VerifyEmail() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const verificationRole = location.state?.role
    || sessionStorage.getItem("verificationRole")
    || "";
  const { verifyEmail, resendVerification } = useAuth();
  const { t } = usePreferences();
  const [preservedNext] = useState(
    () =>
      getNextRedirect(searchParams, "")
      || getSafeRedirect(location.state?.next, "")
      || getSafeRedirect(sessionStorage.getItem("redirectNext"), ""),
  );
  const translationRef = useRef(t);
  const registrationEmailSent = location.state?.emailSent === true;
  const registrationEmailFailed = location.state?.emailSent === false;
  const [email, setEmail] = useState(() => {
    const stateEmail = location.state?.email;
    return typeof stateEmail === "string"
      ? stateEmail
      : sessionStorage.getItem("verificationEmail") || "";
  });
  const [state, setState] = useState(
    token ? "loading" : registrationEmailSent ? "sent" : "needs-resend",
  );
  const [feedback, setFeedback] = useState(() => {
    if (registrationEmailSent) {
      return {
        type: "success",
        message: t("auth.verifySentNotice"),
      };
    }
    if (registrationEmailFailed) {
      return { type: "error", message: t("auth.verifyEmailFailed") };
    }
    return { type: "", message: "" };
  });
  const [showResendForm, setShowResendForm] = useState(!registrationEmailSent);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    translationRef.current = t;
  }, [t]);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;

    verifyEmail(token)
      .then((verification) => {
        if (!active) return;
        if (typeof verification.email === "string") {
          setEmail(verification.email);
        }
        setState("success");
        setFeedback({
          type: "success",
          message: translationRef.current("auth.emailConfirmed"),
        });
        sessionStorage.removeItem("verificationEmail");
        sessionStorage.removeItem("redirectNext");
      })
      .catch((error) => {
        if (!active) return;
        setState("needs-resend");
        setShowResendForm(true);
        setFeedback({
          type: "error",
          message: error.status === 400
            ? translationRef.current("auth.invalidVerifyLink")
            : translationRef.current("auth.verifyEmailFailed"),
        });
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

    if (!emailPattern.test(normalizedEmail)) {
      setFeedback({ type: "error", message: t("auth.invalidEmail") });
      return;
    }

    setIsResending(true);
    setFeedback({ type: "", message: "" });
    try {
      await resendVerification(normalizedEmail);
      sessionStorage.setItem("verificationEmail", normalizedEmail);
      if (preservedNext) sessionStorage.setItem("redirectNext", preservedNext);
      setEmail(normalizedEmail);
      setState("sent");
      setShowResendForm(false);
      setFeedback({
        type: "success",
        message: t("auth.verifySuccessNotice"),
      });
      setCooldown(60);
    } catch {
      setFeedback({
        type: "error",
        message: t("auth.resendFailed"),
      });
    } finally {
      setIsResending(false);
    }
  }

  const title = state === "sent"
    ? t("auth.verifyCheckInbox")
    : state === "loading"
      ? t("auth.verifyLoadingTitle")
      : state === "success"
        ? t("auth.verifySuccessTitle")
        : t("auth.verifyNeedsResendTitle");
  const description = state === "sent"
    ? t("auth.verifySentDescription")
    : state === "loading"
      ? t("auth.verifyLoading")
      : state === "success"
        ? t("auth.verifySuccessDescription")
        : t("auth.verifyNeedsResendDescription");

  return (
    <div className="verify-page">
      <section className="verify-card" aria-labelledby="verify-title">
        <Link className="auth-brand" to="/" aria-label={t("auth.homeLabel")}>
          Academia<span className="auth-brand-dot" aria-hidden="true">.</span>
        </Link>
        <h1 id="verify-title">{title}</h1>
        <p className="verify-description">{description}</p>

        {state === "loading" && (
          <div className="verify-loading" role="status" aria-live="polite">
            <span className="verify-loading-indicator" aria-hidden="true" />
            <span>{t("auth.verifyLoading")}</span>
          </div>
        )}

        {state === "sent" && (
          <div className="verify-instructions">
            {email && (
              <p className="verify-target">
                {t("auth.verifyAddress")} <strong>{email}</strong>
              </p>
            )}
            <ol>
              <li>
                <span>{t("auth.verifyStepOpen")}</span>
                <small>{t("auth.verifyStepSpam")}</small>
              </li>
              <li>{t("auth.verifyStepClick")}</li>
            </ol>
          </div>
        )}

        {feedback.message && (
          <p
            className={`auth-feedback ${feedback.type || "error"}`}
            role={feedback.type === "error" ? "alert" : "status"}
          >
            {feedback.message}
          </p>
        )}

        {state === "sent" && (
          <button
            className="verify-resend-toggle"
            type="button"
            aria-expanded={showResendForm}
            aria-controls="verification-resend-form"
            onClick={() => setShowResendForm((visible) => !visible)}
          >
            {showResendForm ? t("auth.verifyHideResend") : t("auth.verifyResendToggle")}
          </button>
        )}

        {(state === "needs-resend" || (state === "sent" && showResendForm)) && (
          <form
            id="verification-resend-form"
            className="auth-form verify-resend-form"
            onSubmit={handleResend}
          >
            <label htmlFor="verification-email">{t("auth.verifyEmailLabel")}</label>
            <input
              id="verification-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t("auth.verifyEmailPlaceholder")}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (feedback.type === "error") setFeedback({ type: "", message: "" });
              }}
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

        {state === "success" && (
          <Link
            className="btn btn-primary verify-continue"
            to={appendNextParam("/login", preservedNext)}
            state={{ email, role: verificationRole, next: preservedNext || undefined }}
          >
            {t("auth.verifyContinue")}
          </Link>
        )}

        {state !== "success" && (
          <p className="auth-footer">
            <Link className="auth-link" to={appendNextParam("/create-account", preservedNext)}>
              {t("auth.backToSignup")}
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}
