import { getRefreshCookieSameSite } from "../config/auth.js";
import { CSRF_COOKIE_NAME } from "../services/tokenService.js";

// SameSite=Lax/Strict already blocks cross-site cookie sends. For split-origin
// deployments using SameSite=None, enforce a double-submit CSRF token.
export default function csrfProtection(req, res, next) {
  if (getRefreshCookieSameSite() !== "none") {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get("x-csrf-token");
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({
      message: "CSRF tokeni noto‘g‘ri yoki yo‘q.",
    });
  }

  return next();
}
