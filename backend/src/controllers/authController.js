import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import User from "../models/User.js";
import transporter from "../config/nodemailer.js";
import {
  getPasswordResetTokenLifetimeMs,
  getRefreshTokenLifetimeMs,
  getVerificationTokenLifetimeMs,
  signAccessToken,
} from "../config/auth.js";

const saltRounds = 12;
const minimumPasswordLength = 8;
const maximumPasswordBytes = 72;
const verificationResendCooldownMs = 60 * 1000;
const refreshCookieName = "eduflow_refresh";
const refreshCookiePath = "/api/auth";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const verificationResponseMessage =
  "If an unverified account exists for this address, a verification email will be sent.";
const passwordResetResponseMessage =
  "If a verified account exists for this address, password reset instructions will be sent.";
const invalidCredentialsMessage = "Email or password is incorrect.";

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.trim().length <= 254 &&
    emailPattern.test(email.trim())
  );
}

function isValidPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= minimumPasswordLength &&
    Buffer.byteLength(password, "utf8") <= maximumPasswordBytes
  );
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function isRequestObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function createToken() {
  return randomBytes(32).toString("base64url");
}

function tokenHasValidFormat(token) {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

function getPublicUser(user) {
  return {
    id: user.id || String(user._id),
    name: user.name,
    email: user.email,
    role: user.role === "instructor" ? "teacher" : user.role,
  };
}

function getFrontendOrigin() {
  const configuredOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
  return new URL(configuredOrigin).origin;
}

function emailIsConfigured() {
  return Boolean(
    process.env.EMAIL_USER?.trim() &&
    process.env.EMAIL_PASS?.replace(/\s+/g, ""),
  );
}

function emailConfigurationError() {
  return new Error("EMAIL_USER and EMAIL_PASS must be configured to send account emails.");
}

function verificationEmailText(name, token, reason) {
  const verificationUrl = new URL("/verify-email", getFrontendOrigin());
  verificationUrl.searchParams.set("token", token);
  const expiresInHours = getVerificationTokenLifetimeMs() / (60 * 60 * 1000);
  const requestText = reason === "registration"
    ? "If you did not create an account, you can ignore this email."
    : "If you did not request this email, you can ignore it.";

  return {
    subject: "Verify your EduFlow account",
    text: `Hello ${name},\n\nVerify your email address using this link:\n${verificationUrl.href}\n\nThis link expires in ${expiresInHours} hour(s). ${requestText}`,
  };
}

async function sendAccountEmail({ to, subject, text }) {
  if (!emailIsConfigured()) {
    throw emailConfigurationError();
  }

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER.trim(),
      to,
      subject,
      text,
    });
    return true;
  } catch (error) {
    console.error("Account email delivery failed:", {
      code: error?.code,
      responseCode: error?.responseCode,
      command: error?.command,
    });
    return false;
  }
}

function setRefreshCookie(res, token, expiresAt, rememberMe) {
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: refreshCookiePath,
  };

  if (rememberMe) {
    options.maxAge = Math.max(0, expiresAt.getTime() - Date.now());
  }

  res.cookie(refreshCookieName, token, options);
}

function clearRefreshCookie(res) {
  res.clearCookie(refreshCookieName, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: refreshCookiePath,
  });
}

async function revokeRefreshFamily(userId, familyId) {
  await User.updateOne(
    { _id: userId },
    { $set: { "refreshTokens.$[session].revokedAt": new Date() } },
    {
      arrayFilters: [
        {
          "session.familyId": familyId,
          "session.revokedAt": null,
        },
      ],
    },
  );
}

function getVerificationFields() {
  return "+emailVerificationTokenHash +emailVerificationExpiresAt +lastVerificationEmailSentAt";
}

// POST /api/auth/register
export async function register(req, res, next) {
  const body = req.body;
  if (!isRequestObject(body)) {
    return res.status(400).json({ message: "A JSON object is required." });
  }

  const { name, email, password } = body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 80 ||
    !isValidEmail(email) ||
    typeof password !== "string"
  ) {
    return res.status(400).json({
      message: "Please provide a valid name, email, and password.",
    });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({
      message: "Password must contain at least 8 characters and cannot exceed 72 UTF-8 bytes.",
    });
  }

  if (!emailIsConfigured()) {
    return res.status(503).json({
      message: "Email delivery is not configured. Please contact support.",
    });
  }

  const normalizedEmail = normalizeEmail(email);
  const normalizedName = name.trim();

  try {
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      if (!existingUser.emailVerified) {
        return res.status(409).json({
          message: "An account is already awaiting verification. Use the resend verification option.",
        });
      }

      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const token = createToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + getVerificationTokenLifetimeMs());
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: await bcrypt.hash(password, saltRounds),
      role: "student",
      emailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: expiresAt,
      lastVerificationEmailSentAt: new Date(),
    });

    const verificationEmail = verificationEmailText(normalizedName, token, "registration");
    const sent = await sendAccountEmail({
      to: normalizedEmail,
      ...verificationEmail,
    });

    if (!sent) {
      await User.updateOne(
        { _id: user._id, emailVerificationTokenHash: tokenHash },
        {
          $unset: {
            emailVerificationTokenHash: "",
            emailVerificationExpiresAt: "",
            lastVerificationEmailSentAt: "",
          },
        },
      );
      return res.status(201).json({
        message: "Your account was created, but the verification email could not be sent. Please request another email.",
        emailSent: false,
        user: getPublicUser(user),
      });
    }

    return res.status(201).json({
      message: "Registration successful. A verification link has been emailed.",
      emailSent: true,
      user: getPublicUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    return next(error);
  }
}

// POST /api/auth/verify-email
export async function verifyEmail(req, res, next) {
  const { token } = req.body || {};
  if (!tokenHasValidFormat(token)) {
    return res.status(400).json({ message: "A valid verification token is required." });
  }

  const tokenHash = hashToken(token);

  try {
    const user = await User.findOne({ emailVerificationTokenHash: tokenHash })
      .select(getVerificationFields());

    if (!user) {
      return res.status(400).json({ message: "The verification link is invalid or has expired." });
    }

    if (user.emailVerified) {
      return res.status(200).json({ message: "This email address is already verified." });
    }

    if (!user.emailVerificationExpiresAt || user.emailVerificationExpiresAt.getTime() <= Date.now()) {
      await User.updateOne(
        { _id: user._id, emailVerificationTokenHash: tokenHash, emailVerified: false },
        { $unset: { emailVerificationTokenHash: "", emailVerificationExpiresAt: "" } },
      );
      return res.status(400).json({ message: "The verification link is invalid or has expired." });
    }

    const result = await User.updateOne(
      {
        _id: user._id,
        emailVerified: false,
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: { $gt: new Date() },
      },
      {
        $set: { emailVerified: true },
        $unset: {
          emailVerificationExpiresAt: "",
          lastVerificationEmailSentAt: "",
          emailVerificationCodeHash: "",
          emailVerificationAttempts: "",
        },
      },
    );

    if (result.modifiedCount !== 1) {
      const verifiedUser = await User.findOne({
        _id: user._id,
        emailVerified: true,
        emailVerificationTokenHash: tokenHash,
      });
      if (verifiedUser) {
        return res.status(200).json({ message: "This email address is already verified." });
      }

      return res.status(400).json({ message: "The verification link is invalid or has expired." });
    }

    return res.status(200).json({ message: "Email verified successfully." });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/resend-verification
export async function resendVerificationEmail(req, res, next) {
  const { email } = req.body || {};
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "A valid email address is required." });
  }

  if (!emailIsConfigured()) {
    return res.status(503).json({ message: "Email delivery is not configured. Please contact support." });
  }

  try {
    const user = await User.findOne({
      email: normalizeEmail(email),
      emailVerified: false,
    }).select(getVerificationFields());

    if (!user) {
      return res.status(200).json({ message: verificationResponseMessage });
    }

    const sentAt = user.lastVerificationEmailSentAt;
    if (sentAt && sentAt.getTime() + verificationResendCooldownMs > Date.now()) {
      return res.status(200).json({ message: verificationResponseMessage });
    }

    const token = createToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + getVerificationTokenLifetimeMs());
    const previousState = {
      tokenHash: user.emailVerificationTokenHash,
      expiresAt: user.emailVerificationExpiresAt,
      sentAt: user.lastVerificationEmailSentAt,
    };

    const cooldownQuery = sentAt
      ? { lastVerificationEmailSentAt: { $lte: new Date(Date.now() - verificationResendCooldownMs) } }
      : {
          $or: [
            { lastVerificationEmailSentAt: { $exists: false } },
            { lastVerificationEmailSentAt: null },
          ],
        };
    const reservedUser = await User.findOneAndUpdate(
      { _id: user._id, emailVerified: false, ...cooldownQuery },
      {
        $set: {
          emailVerificationTokenHash: tokenHash,
          emailVerificationExpiresAt: expiresAt,
          lastVerificationEmailSentAt: new Date(),
        },
        $unset: {
          emailVerificationCodeHash: "",
          emailVerificationAttempts: "",
        },
      },
      { new: true },
    );

    if (!reservedUser) {
      return res.status(200).json({ message: verificationResponseMessage });
    }

    const verificationEmail = verificationEmailText(user.name, token, "resend");
    const sent = await sendAccountEmail({
      to: user.email,
      ...verificationEmail,
    });

    if (!sent) {
      const restore = {
        $unset: {},
        $set: {},
      };
      if (previousState.tokenHash) {
        restore.$set.emailVerificationTokenHash = previousState.tokenHash;
      } else {
        restore.$unset.emailVerificationTokenHash = "";
      }
      if (previousState.expiresAt) {
        restore.$set.emailVerificationExpiresAt = previousState.expiresAt;
      } else {
        restore.$unset.emailVerificationExpiresAt = "";
      }
      if (previousState.sentAt) {
        restore.$set.lastVerificationEmailSentAt = previousState.sentAt;
      } else {
        restore.$unset.lastVerificationEmailSentAt = "";
      }
      if (!Object.keys(restore.$set).length) delete restore.$set;
      if (!Object.keys(restore.$unset).length) delete restore.$unset;
      await User.updateOne(
        { _id: user._id, emailVerificationTokenHash: tokenHash },
        restore,
      );
      return res.status(503).json({
        message: "The verification email could not be delivered. Please try again later.",
      });
    }

    return res.status(200).json({ message: verificationResponseMessage });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/login
export async function login(req, res, next) {
  const body = req.body;
  if (
    !isRequestObject(body) ||
    !isValidEmail(body.email) ||
    typeof body.password !== "string" ||
    body.password.length === 0 ||
    Buffer.byteLength(body.password, "utf8") > maximumPasswordBytes
  ) {
    return res.status(400).json({ message: "A valid email address and password are required." });
  }

  try {
    const user = await User.findOne({ email: normalizeEmail(body.email) })
      .select("+password +refreshTokens");
    const passwordMatches = user && await bcrypt.compare(body.password, user.password);

    if (!passwordMatches) {
      return res.status(401).json({ message: invalidCredentialsMessage });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        message: "Please verify your email address before logging in.",
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    const now = new Date();
    const refreshToken = createToken();
    const refreshExpiresAt = new Date(now.getTime() + getRefreshTokenLifetimeMs());
    const familyId = randomUUID();
    const stored = await User.updateOne(
      { _id: user._id },
      {
        $push: {
          refreshTokens: {
            tokenHash: hashToken(refreshToken),
            familyId,
            expiresAt: refreshExpiresAt,
            rememberMe: body.rememberMe === true,
            revokedAt: null,
            createdAt: now,
          },
        },
      },
    );

    if (stored.modifiedCount !== 1) {
      return next(new Error("Could not create a refresh session."));
    }

    setRefreshCookie(res, refreshToken, refreshExpiresAt, body.rememberMe === true);
    return res.status(200).json({
      accessToken: signAccessToken(user, familyId),
      user: getPublicUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/refresh
export async function refresh(req, res, next) {
  const refreshToken = req.cookies?.[refreshCookieName];
  if (!tokenHasValidFormat(refreshToken)) {
    clearRefreshCookie(res);
    return res.status(401).json({ message: "A valid refresh session is required." });
  }

  const tokenHash = hashToken(refreshToken);

  try {
    const user = await User.findOne({ "refreshTokens.tokenHash": tokenHash })
      .select("+refreshTokens");
    if (!user) {
      clearRefreshCookie(res);
      return res.status(401).json({ message: "A valid refresh session is required." });
    }

    const session = user.refreshTokens.find((entry) => entry.tokenHash === tokenHash);
    if (!session) {
      clearRefreshCookie(res);
      return res.status(401).json({ message: "A valid refresh session is required." });
    }

    if (session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      await revokeRefreshFamily(user._id, session.familyId);
      clearRefreshCookie(res);
      return res.status(401).json({ message: "A valid refresh session is required." });
    }

    if (!user.emailVerified) {
      await revokeRefreshFamily(user._id, session.familyId);
      clearRefreshCookie(res);
      return res.status(403).json({ message: "Please verify your email address before logging in." });
    }

    const now = new Date();
    const nextRefreshToken = createToken();
    const nextExpiresAt = new Date(now.getTime() + getRefreshTokenLifetimeMs());
    const rotated = await User.updateOne(
      {
        _id: user._id,
        refreshTokens: {
          $elemMatch: {
            tokenHash,
            revokedAt: null,
            expiresAt: { $gt: now },
          },
        },
      },
      {
        $set: { "refreshTokens.$.revokedAt": now },
        $push: {
          refreshTokens: {
            tokenHash: hashToken(nextRefreshToken),
            familyId: session.familyId,
            expiresAt: nextExpiresAt,
            rememberMe: session.rememberMe === true,
            revokedAt: null,
            createdAt: now,
          },
        },
      },
    );

    if (rotated.modifiedCount !== 1) {
      await revokeRefreshFamily(user._id, session.familyId);
      clearRefreshCookie(res);
      return res.status(401).json({ message: "A valid refresh session is required." });
    }

    setRefreshCookie(res, nextRefreshToken, nextExpiresAt, session.rememberMe === true);
    return res.status(200).json({
      accessToken: signAccessToken(user, session.familyId),
      user: getPublicUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/logout
export async function logout(req, res, next) {
  const refreshToken = req.cookies?.[refreshCookieName];
  clearRefreshCookie(res);

  if (!tokenHasValidFormat(refreshToken)) {
    return res.status(200).json({ message: "Logged out successfully." });
  }

  try {
    const user = await User.findOne({ "refreshTokens.tokenHash": hashToken(refreshToken) })
      .select("+refreshTokens");
    const session = user?.refreshTokens.find(
      (entry) => entry.tokenHash === hashToken(refreshToken),
    );

    if (user && session) {
      await revokeRefreshFamily(user._id, session.familyId);
    }

    return res.status(200).json({ message: "Logged out successfully." });
  } catch (error) {
    return next(error);
  }
}

// GET /api/auth/me
export function me(req, res) {
  return res.status(200).json({ user: req.user });
}

// POST /api/auth/forgot-password
export async function forgotPassword(req, res, next) {
  const { email } = req.body || {};
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "A valid email address is required." });
  }

  if (!emailIsConfigured()) {
    return res.status(503).json({ message: "Email delivery is not configured. Please contact support." });
  }

  try {
    const user = await User.findOne({
      email: normalizeEmail(email),
      emailVerified: true,
    });

    if (user) {
      const token = createToken();
      const tokenHash = hashToken(token);
      const expiresAt = new Date(Date.now() + getPasswordResetTokenLifetimeMs());
      await User.updateOne(
        { _id: user._id, emailVerified: true },
        {
          $set: {
            passwordResetTokenHash: tokenHash,
            passwordResetExpiresAt: expiresAt,
          },
        },
      );

      const resetUrl = new URL("/reset-password", getFrontendOrigin());
      resetUrl.searchParams.set("token", token);
      const expiresInMinutes = getPasswordResetTokenLifetimeMs() / (60 * 1000);
      const sent = await sendAccountEmail({
        to: user.email,
        subject: "Reset your EduFlow password",
        text: `Hello ${user.name},\n\nReset your password using this link:\n${resetUrl.href}\n\nThis link expires in ${expiresInMinutes} minute(s). If you did not request a reset, you can ignore this email.`,
      });

      if (!sent) {
        await User.updateOne(
          { _id: user._id, passwordResetTokenHash: tokenHash },
          { $unset: { passwordResetTokenHash: "", passwordResetExpiresAt: "" } },
        );
      }
    }

    return res.status(200).json({ message: passwordResetResponseMessage });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/reset-password
export async function resetPassword(req, res, next) {
  const { token, password } = req.body || {};
  if (!tokenHasValidFormat(token) || !isValidPassword(password)) {
    return res.status(400).json({
      message: "A valid reset token and a password of at least 8 characters are required.",
    });
  }

  const tokenHash = hashToken(token);

  try {
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select("+passwordResetTokenHash +passwordResetExpiresAt");

    if (!user) {
      return res.status(400).json({ message: "The password reset link is invalid or has expired." });
    }

    const updated = await User.updateOne(
      {
        _id: user._id,
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      },
      {
        $set: {
          password: await bcrypt.hash(password, saltRounds),
          "refreshTokens.$[session].revokedAt": new Date(),
        },
        $unset: { passwordResetTokenHash: "", passwordResetExpiresAt: "" },
      },
      {
        arrayFilters: [{ "session.revokedAt": null }],
      },
    );

    if (updated.modifiedCount !== 1) {
      return res.status(400).json({ message: "The password reset link is invalid or has expired." });
    }

    return res.status(200).json({ message: "Your password has been reset. Please log in with your new password." });
  } catch (error) {
    return next(error);
  }
}
