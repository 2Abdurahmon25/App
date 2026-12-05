import nodemailer from "nodemailer";
import { getEmail } from "./CreateAccount";
export default function VerifyEmail() {
  const userEmail = getEmail();
  function generateVerificationCode() {
    const randomNumber = Math.floor(Math.random() * 100000); 
  }
  return (
    <main>
      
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
                backgroundColor: "#ffffff",
                padding: "42px",
                borderRadius: "18px",
                boxShadow: "rgba(0, 0, 0, 0.25) 0px 54px 55px, rgba(0, 0, 0, 0.12) 0px -12px 30px, rgba(0, 0, 0, 0.12) 0px 4px 6px, rgba(0, 0, 0, 0.17) 0px 12px 13px, rgba(0, 0, 0, 0.09) 0px -3px 5px",
                border: "1px solid #eef0f4",
                boxSizing: "border-box",
              }}
            >
              <h1
                style={{
                  fontSize: "27px",
                  fontWeight: "750",
                  color: "#171c28",
                  margin: "0 0 9px",
                  letterSpacing: "-0.8px",
                  paddingLeft: "50px",
                }}
              >
                Akkaunt yarating
              </h1>
      
              <form onSubmit={handleSubmit} noValidate>
                <div style={fieldStyle}>
                  <label htmlFor="signup-name" style={labelStyle}>To'liq nomingizni kiriting</label>
                  <input
                    style={inputStyle}
                    type="text"
                    id="signup-name"
                    name="name"
                    placeholder="Ismingiz"
                    value={form.name}
                    onChange={handleChange}
                    required
                    autoComplete="name"
                    disabled={isSubmitting || isRedirecting}
                  />
                </div>
      
                <div style={fieldStyle}>
                  <label htmlFor="signup-email" style={labelStyle}>Elektron pochta manzili</label>
                  <input
                    style={inputStyle}
                    type="email"
                    id="signup-email"
                    name="email"
                    placeholder="ali@example.com"
                    value={form.email}
                    onChange={handleChange}
                    required
                    autoComplete="email"
                    disabled={isSubmitting || isRedirecting}
                  />
                </div>
      
                <div style={fieldStyle}>
                  <label htmlFor="signup-password" style={labelStyle}>Parol</label>
                  <input
                    style={inputStyle}
                    type={showPassword ? "text" : "password"}
                    id="signup-password"
                    name="password"
                    placeholder="Parol yarating"
                    value={form.password}
                    onChange={handleChange}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    disabled={isSubmitting || isRedirecting}
                  />
                </div>
      
                <div style={fieldStyle}>
                  <label htmlFor="signup-confirm-password" style={labelStyle}>Parolni tasdiqlang</label>
                  <input
                    style={inputStyle}
                    type={showPassword ? "text" : "password"}
                    id="signup-confirm-password"
                    name="confirmPassword"
                    placeholder="Parolni qayta kiriting"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    disabled={isSubmitting || isRedirecting}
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
                    disabled={isSubmitting || isRedirecting}
                  />
                  Parollarni ko'rsatish
                </label>
      
                {feedback.message && (
                  <p
                    role={feedback.type === "error" ? "alert" : "status"}
                    aria-live="polite"
                    style={{
                      color: feedback.type === "error" ? "#b42318" : "#18794e",
                      fontSize: "13px",
                      margin: "0 0 16px",
                    }}
                  >
                    {feedback.message}
                  </p>
                )}
      
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isSubmitting || isRedirecting}
                  aria-busy={isSubmitting || isRedirecting}
                  style={{
                    width: "100%",
                    padding: "14px",
                    fontSize: "14px",
                    borderRadius: "9px",
                    opacity: isSubmitting || isRedirecting ? 0.7 : 1,
                    cursor: isSubmitting || isRedirecting ? "wait" : "pointer",
                  }}
                >
                  {isRedirecting
                    ? "Email tasdiqlash sahifasiga yo'naltirilmoqda..."
                    : isSubmitting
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
                  marginBottom: 0,
                }}
              >
                Akkauntingiz bormi?{" "}
                <a
                  href="/login"
                  style={{
                    color: "#2563eb",
                    fontWeight: "650",
                    textDecoration: "none",
                  }}
                >
                  Kirish
                </a>
              </p>
            </div>
          </div>
    </main>
  );
}