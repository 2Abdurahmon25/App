import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/Button";
import useAuth from "../../context/useAuth.js";
import "./AuthPages.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  async function handleSubmit(event) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!emailPattern.test(normalizedEmail)) {
      setFeedback({ type: "error", message: "Enter a valid email address." });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ type: "", message: "" });
    try {
      const result = await forgotPassword(normalizedEmail);
      setFeedback({
        type: "success",
        message: result.message || "If an account exists, password reset instructions will be sent.",
      });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "The request could not be completed." });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="forgot-title">
        <h1 id="forgot-title">Forgot your password?</h1>
        <p className="auth-description">
          Enter your account email. If it is registered, we will send a secure reset link.
        </p>
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="forgot-email">Email address</label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setFeedback({ type: "", message: "" });
            }}
            disabled={isSubmitting}
            required
          />
          {feedback.message && (
            <p className={`auth-feedback ${feedback.type === "success" ? "success" : ""}`} role={feedback.type === "error" ? "alert" : "status"}>
              {feedback.message}
            </p>
          )}
          <Button type="submit" variant="primary" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? "Sending..." : "Send reset link"}
          </Button>
        </form>
        <p className="auth-footer">
          <Link className="auth-link" to="/login">Back to sign in</Link>
        </p>
      </section>
    </main>
  );
}
