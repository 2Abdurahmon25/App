import User from "../models/User.js";
import { verifyAccessToken } from "../config/auth.js";
import { hasActiveSessionFamily } from "../services/tokenService.js";
import { sanitizeProfile } from "../services/profileSanitizers.js";

export default async function authenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const match = /^Bearer ([^\s]+)$/i.exec(authorization);

  if (!match) {
    return res.status(401).json({ message: "Tizimga kirish talab qilinadi." });
  }

  try {
    const payload = verifyAccessToken(match[1]);
    if (
      typeof payload !== "object" ||
      typeof payload.sub !== "string" ||
      typeof payload.sid !== "string"
    ) {
      return res.status(401).json({ message: "Kirish tokeni noto‘g‘ri yoki muddati tugagan." });
    }

    const user = await User.findById(payload.sub)
      .select("name email role emailVerified profile");
    const activeSession = user
      ? await hasActiveSessionFamily(user.id || String(user._id), payload.sid)
      : false;
    if (
      !user ||
      !user.emailVerified ||
      !activeSession
    ) {
      return res.status(401).json({ message: "Kirish tokeni noto‘g‘ri yoki muddati tugagan." });
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role === "instructor" ? "teacher" : user.role,
      profile: sanitizeProfile(user.profile),
    };
    req.sessionFamilyId = payload.sid;

    return next();
  } catch (error) {
    if (error?.name === "JsonWebTokenError" || error?.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Kirish tokeni noto‘g‘ri yoki muddati tugagan." });
    }

    return next(error);
  }
}

export async function optionalAuthenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const match = /^Bearer ([^\s]+)$/i.exec(authorization);

  if (!match) {
    return next();
  }

  try {
    const payload = verifyAccessToken(match[1]);
    if (
      typeof payload === "object" &&
      typeof payload.sub === "string" &&
      typeof payload.sid === "string"
    ) {
      const user = await User.findById(payload.sub)
        .select("name email role emailVerified");
      const activeSession = user
        ? await hasActiveSessionFamily(user.id || String(user._id), payload.sid)
        : false;
      if (user && user.emailVerified && activeSession) {
        req.user = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role === "instructor" ? "teacher" : user.role,
        };
      }
    }
  } catch {
    // Ignore invalid optional token
  }

  return next();
}
