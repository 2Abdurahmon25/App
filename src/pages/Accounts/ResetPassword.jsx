import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState(token ? "" : "The password reset link is missing.");

  async function handleSubmit(event) {
    event.preventDefault();
    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await resetPassword(token, password);
      setIsComplete(true);
    } catch (requestError) {
      setError(requestError.message || "The password could not be reset.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="reset-title">
        <h1 id="reset-title">Choose a new password</h1>
        <p className="auth-description">
          {isComplete
            ? "Your password was changed. Sign in with your new password."
            : "Create a password with at least 8 characters."}
        </p>

        {isComplete ? (
          <p className="auth-feedback success" role="status">
            Password reset complete. <Link className="auth-link" to="/login">Sign in</Link>
          </p>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <label htmlFor="reset-password">New password</label>
            <input
              id="reset-password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
              disabled={isSubmitting || !token}
              required
            />
            <label htmlFor="reset-confirm-password">Confirm new password</label>
            <input
              id="reset-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setError("");
              }}
              disabled={isSubmitting || !token}
              required
            />
            {error && <p className="auth-feedback" role="alert">{error}</p>}
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting || !token}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? "Updating password..." : "Reset password"}
            </Button>
          </form>
        )}
        {!isComplete && (
          <p className="auth-footer">
            <Link className="auth-link" to="/forgot-password">Request another reset link</Link>
          </p>
        )}
      </section>
    </main>
  );
}
