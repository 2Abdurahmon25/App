import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { login, sessionError } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!emailPattern.test(normalizedEmail) || !password) {
      setError("Enter a valid email address and password.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      await login({ email: normalizedEmail, password, rememberMe });
      const returnTo = location.state?.from?.pathname;
      navigate(returnTo?.startsWith("/") ? returnTo : "/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Sign in could not be completed.");
      if (requestError.code === "EMAIL_NOT_VERIFIED") {
        sessionStorage.setItem("verificationEmail", normalizedEmail);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <h1 id="login-title">Welcome back</h1>
        <p className="auth-description">Sign in to continue your learning journey.</p>
        {sessionError && (
          <p className="auth-feedback" role="status">{sessionError}</p>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
            }}
            disabled={isSubmitting}
            required
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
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
            {showPassword ? "Hide password" : "Show password"}
          </button>

          <div className="auth-inline-options">
            <label className="auth-checkbox">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                disabled={isSubmitting}
              />
              Remember me
            </label>
            <Link className="auth-link" to="/forgot-password">
              Forgot password?
            </Link>
          </div>

          {error && <p className="auth-feedback" role="alert">{error}</p>}

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <p className="auth-footer">
          New to EduFlow? <Link className="auth-link" to="/create-account">Create an account</Link>
        </p>
        {error && error.includes("verify") && (
          <p className="auth-footer">
            <Link className="auth-link" to="/verify-email">Resend the verification email</Link>
          </p>
        )}
      </section>
    </main>
  );
}
