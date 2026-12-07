
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";
import "./VerifyEmail.css";

export default function VerifyEmail() {
  const [email, setEmail] = useState(
    () => sessionStorage.getItem("verificationEmail") || ""
  );
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const { verifyEmail, resendVerification } = useAuth();
  const [state, setState] = useState(token ? "loading" : "failure");
  const [message, setMessage] = useState(
    token ? "" : "The verification link is missing. Enter your email to request another one."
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
        setMessage(result.message || "Your email has been verified.");
        sessionStorage.removeItem("verificationEmail");
      })
      .catch((error) => {
        if (!active) return;
        setState("failure");
        setMessage(error.message || "This verification link is invalid or has expired.");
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
      setMessage("Enter a valid email address.");
      return;
    }

    setIsResending(true);
    try {
      const result = await resendVerification(normalizedEmail);
      setState("sent");
      setMessage(result.message || "If an unverified account exists, a verification email will be sent.");
      setCooldown(60);
    } catch (error) {
      setState("failure");
      setMessage(error.message || "The verification email could not be requested.");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <main className="verify-page">
      <section className="verify-card" aria-labelledby="verify-title">
        <p className="verify-eyebrow">SECURITY &amp; VERIFICATION</p>
        <h1 id="verify-title">
          {state === "success" ? "Email verified" : "Verify your email"}
        </h1>
        <p className="verify-description">
          {state === "loading"
            ? "Checking your verification link..."
            : state === "success"
              ? "Your account is ready. Sign in to continue."
              : "Use the link in your email, or request a new verification email below."}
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
            <label htmlFor="verification-email">Email address</label>
            <input
              id="verification-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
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
                ? "Requesting email..."
                : cooldown > 0
                  ? `Try again in ${cooldown}s`
                  : "Resend verification email"}
            </Button>
          </form>
        )}

        <p className="auth-footer">
          <Link className="auth-link" to={state === "success" ? "/login" : "/create-account"}>
            {state === "success" ? "Go to sign in" : "Back to sign up"}
          </Link>
        </p>
      </section>
    </main>
  );
}
