
import bcrypt from "bcryptjs";
import {
  createHmac,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

import transporter from "../config/nodemailer.js";
import User from "../models/User.js";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const saltRounds = 12;

const verificationCodeLifetimeMs = 10 * 60 * 1000;
const resendCooldownMs = 60 * 1000;

const maximumVerificationAttempts = 5;
const minimumPasswordLength = 8;
const maximumPasswordBytes = 72;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const invalidCodeMessage =
  "The verification code is invalid or has expired.";

const resendResponseMessage =
  "If an unverified account exists for this address, a new code will be sent.";


// --------------------------------------------------
// VALIDATION
// --------------------------------------------------

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    emailPattern.test(email.trim())
  );
}

function isValidVerificationCode(code) {
  return (
    typeof code === "string" &&
    /^\d{6}$/.test(code)
  );
}

function isValidPassword(password) {
  if (typeof password !== "string") {
    return false;
  }

  if (password.length < minimumPasswordLength) {
    return false;
  }

  // bcrypt only processes up to 72 bytes.
  if (Buffer.byteLength(password, "utf8") > maximumPasswordBytes) {
    return false;
  }

  return true;
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}


// --------------------------------------------------
// EMAIL CONFIGURATION
// --------------------------------------------------

function emailIsConfigured() {
  const sender = process.env.EMAIL_USER?.trim();
  const password = process.env.EMAIL_PASS?.replace(/\s+/g, "");
  const secret = process.env.EMAIL_VERIFICATION_SECRET?.trim();

  return Boolean(
    sender &&
    password &&
    secret &&
    secret.length >= 32
  );
}

function emailConfigurationErrorMessage() {
  return (
    "Email configuration is incomplete. Check EMAIL_USER, " +
    "EMAIL_PASS, and EMAIL_VERIFICATION_SECRET in backend.env."
  );
}


// --------------------------------------------------
// VERIFICATION CODE GENERATION AND HASHING
// --------------------------------------------------

function createVerificationCode() {
  return String(randomInt(100000, 1000000));
}

function hashVerificationCode(code) {
  const secret = process.env.EMAIL_VERIFICATION_SECRET;

  if (!secret) {
    throw new Error("EMAIL_VERIFICATION_SECRET is missing.");
  }

  return createHmac("sha256", secret)
    .update(code)
    .digest("hex");
}

function verificationHashesMatch(storedHash, submittedCode) {
  if (
    typeof storedHash !== "string" ||
    !/^[a-f0-9]{64}$/i.test(storedHash)
  ) {
    return false;
  }

  const storedBuffer = Buffer.from(storedHash, "hex");

  const submittedBuffer = Buffer.from(
    hashVerificationCode(submittedCode),
    "hex"
  );

  if (storedBuffer.length !== submittedBuffer.length) {
    return false;
  }

  return timingSafeEqual(storedBuffer, submittedBuffer);
}


// --------------------------------------------------
// EMAIL DELIVERY
// --------------------------------------------------

async function sendVerificationEmail(email, name, code) {
  const sender = process.env.EMAIL_USER?.trim();

  try {
    await transporter.sendMail({
      from: sender,
      to: email,

      subject: "Verify your Edu LMS account",

      text: `
Hello ${name},

Your email verification code is:

${code}

This code expires in 10 minutes.

If you did not request this email, you can ignore it.
      `.trim(),
    });

    return {
      sent: true,
    };

  } catch (error) {
    let reason = "delivery";

    if (
      error?.code === "EAUTH" ||
      [534, 535].includes(error?.responseCode)
    ) {
      reason = "authentication";
    } else if (
      [
        "ECONNECTION",
        "ETIMEDOUT",
        "ESOCKET",
        "EDNS",
        "ECONNREFUSED",
      ].includes(error?.code)
    ) {
      reason = "connection";
    }

    // Never log the password or verification code.
    console.error("Verification email failed:", {
      code: error?.code,
      responseCode: error?.responseCode,
      command: error?.command,
    });

    return {
      sent: false,
      reason,
    };
  }
}

function emailDeliveryErrorMessage(reason) {
  if (reason === "authentication") {
    return (
      "Gmail rejected the login. Check EMAIL_PASS and use a Google " +
      "App Password rather than your normal Gmail password."
    );
  }

  if (reason === "connection") {
    return (
      "The backend could not connect to Gmail. Check your internet " +
      "connection and network settings."
    );
  }

  return (
    "The verification email could not be delivered. " +
    "Check the backend terminal for the SMTP error."
  );
}


// --------------------------------------------------
// DATABASE HELPERS
// --------------------------------------------------

function verificationFieldsToSelect() {
  return (
    "+emailVerificationCodeHash " +
    "+emailVerificationExpiresAt " +
    "+emailVerificationAttempts " +
    "+lastVerificationEmailSentAt"
  );
}

function getVerificationSnapshot(user) {
  return {
    codeHash: user.emailVerificationCodeHash,
    expiresAt: user.emailVerificationExpiresAt,
    attempts: user.emailVerificationAttempts ?? 0,
    lastSentAt: user.lastVerificationEmailSentAt,
  };
}

function restoreVerificationSnapshot(user, snapshot) {
  user.set({
    emailVerificationCodeHash: snapshot.codeHash,
    emailVerificationExpiresAt: snapshot.expiresAt,
    emailVerificationAttempts: snapshot.attempts,
    lastVerificationEmailSentAt: snapshot.lastSentAt,
  });
}

function getAttemptCondition(attempts) {
  // Also supports older documents that do not have this field yet.
  if (attempts === 0) {
    return { $in: [0, null] };
  }

  return attempts;
}

function getPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}


// --------------------------------------------------
// REGISTER
// POST /api/auth/register
// --------------------------------------------------

export async function register(req, res, next) {
  const body = req.body;

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return res.status(400).json({
      message: "A JSON object is required.",
    });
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
      message:
        "Password must contain at least 8 characters and cannot exceed 72 UTF-8 bytes.",
    });
  }

  if (!emailIsConfigured()) {
    return res.status(503).json({
      message: emailConfigurationErrorMessage(),
    });
  }

  const normalizedEmail = normalizeEmail(email);
  const normalizedName = name.trim();

  try {
    // Do not create another pending account with the same email.
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      if (existingUser.emailVerified === false) {
        return res.status(409).json({
          message:
            "An account is already awaiting verification. " +
            "Use the resend verification option.",
        });
      }

      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(
      password,
      saltRounds
    );

    const code = createVerificationCode();
    const codeHash = hashVerificationCode(code);

    const expiresAt = new Date(
      Date.now() + verificationCodeLifetimeMs
    );

    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
      role: "student",

      emailVerified: false,

      emailVerificationCodeHash: codeHash,
      emailVerificationExpiresAt: expiresAt,
      emailVerificationAttempts: 0,
      lastVerificationEmailSentAt: new Date(),
    });

    const emailResult = await sendVerificationEmail(
      normalizedEmail,
      normalizedName,
      code
    );

    if (!emailResult.sent) {
      // Keep the pending account, but remove the undelivered code.
      // The user can request another code from the verification page.
      await User.updateOne(
        {
          _id: user._id,
          emailVerified: false,
          emailVerificationCodeHash: codeHash,
        },
        {
          $set: {
            emailVerificationAttempts: 0,
          },
          $unset: {
            emailVerificationCodeHash: "",
            emailVerificationExpiresAt: "",
            lastVerificationEmailSentAt: "",
          },
        }
      );

      return res.status(201).json({
        message:
          "Your account was created, but the verification email " +
          "could not be sent. Please request another code.",
        emailSent: false,
        user: getPublicUser(user),
      });
    }

    return res.status(201).json({
      message:
        "Registration successful. A verification code has been emailed.",
      emailSent: true,
      user: getPublicUser(user),
    });

  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    return next(error);
  }
}


// --------------------------------------------------
// VERIFY EMAIL
// POST /api/auth/verify-email
// --------------------------------------------------

export async function verifyEmail(req, res, next) {
  const body = req.body;

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !isValidEmail(body.email) ||
    !isValidVerificationCode(body.code)
  ) {
    return res.status(400).json({
      message:
        "A valid email address and 6-digit verification code are required.",
    });
  }

  if (!emailIsConfigured()) {
    return res.status(503).json({
      message: emailConfigurationErrorMessage(),
    });
  }

  const email = normalizeEmail(body.email);

  try {
    const user = await User.findOne({
      email,
      emailVerified: false,
    }).select(verificationFieldsToSelect());

    if (!user) {
      return res.status(400).json({
        message: invalidCodeMessage,
      });
    }

    const codeHash = user.emailVerificationCodeHash;
    const expiresAt = user.emailVerificationExpiresAt;

    if (
      !codeHash ||
      !expiresAt ||
      expiresAt.getTime() <= Date.now()
    ) {
      // Remove an expired code so it cannot be reused.
      await User.updateOne(
        {
          _id: user._id,
          emailVerified: false,
          emailVerificationCodeHash: codeHash,
        },
        {
          $set: {
            emailVerificationAttempts: 0,
          },
          $unset: {
            emailVerificationCodeHash: "",
            emailVerificationExpiresAt: "",
          },
        }
      );

      return res.status(400).json({
        message: invalidCodeMessage,
      });
    }

    const attempts = user.emailVerificationAttempts ?? 0;

    if (attempts >= maximumVerificationAttempts) {
      return res.status(429).json({
        message:
          "Too many incorrect attempts. Request a new verification code.",
      });
    }

    const attemptCondition = getAttemptCondition(attempts);

    const matches = verificationHashesMatch(
      codeHash,
      body.code
    );

    if (!matches) {
      const nextAttempts = attempts + 1;

      const update = {
        $inc: {
          emailVerificationAttempts: 1,
        },
      };

      // Invalidate the code after the fifth incorrect attempt.
      if (nextAttempts >= maximumVerificationAttempts) {
        update.$unset = {
          emailVerificationCodeHash: "",
          emailVerificationExpiresAt: "",
        };
      }

      const attemptResult = await User.updateOne(
        {
          _id: user._id,
          emailVerified: false,
          emailVerificationCodeHash: codeHash,
          emailVerificationExpiresAt: {
            $gt: new Date(),
          },
          emailVerificationAttempts: attemptCondition,
        },
        update
      );

      if (attemptResult.modifiedCount !== 1) {
        return res.status(400).json({
          message: invalidCodeMessage,
        });
      }

      if (nextAttempts >= maximumVerificationAttempts) {
        return res.status(429).json({
          message:
            "Too many incorrect attempts. Request a new verification code.",
        });
      }

      return res.status(400).json({
        message: invalidCodeMessage,
        attemptsRemaining:
          maximumVerificationAttempts - nextAttempts,
      });
    }

    // Atomically mark the account verified.
    // The code and attempt count must still match the values we checked.
    const verificationResult = await User.updateOne(
      {
        _id: user._id,
        emailVerified: false,
        emailVerificationCodeHash: codeHash,
        emailVerificationExpiresAt: {
          $gt: new Date(),
        },
        emailVerificationAttempts: attemptCondition,
      },
      {
        $set: {
          emailVerified: true,
        },
        $unset: {
          emailVerificationCodeHash: "",
          emailVerificationExpiresAt: "",
          emailVerificationAttempts: "",
          lastVerificationEmailSentAt: "",
        },
      }
    );

    if (verificationResult.modifiedCount !== 1) {
      return res.status(400).json({
        message: invalidCodeMessage,
      });
    }

    return res.status(200).json({
      message: "Email verified successfully.",
    });

  } catch (error) {
    return next(error);
  }
}


// --------------------------------------------------
// RESEND VERIFICATION EMAIL
// POST /api/auth/resend-verification
// --------------------------------------------------

export async function resendVerificationEmail(req, res, next) {
  const body = req.body;

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !isValidEmail(body.email)
  ) {
    return res.status(400).json({
      message: "A valid email address is required.",
    });
  }

  if (!emailIsConfigured()) {
    return res.status(503).json({
      message: emailConfigurationErrorMessage(),
    });
  }

  const email = normalizeEmail(body.email);

  try {
    const user = await User.findOne({
      email,
      emailVerified: false,
    }).select(verificationFieldsToSelect());

    // Do not reveal whether an account exists.
    if (!user) {
      return res.status(200).json({
        message: resendResponseMessage,
      });
    }

    // Enforce a cooldown for each account.
    const lastSentAt = user.lastVerificationEmailSentAt;

    if (lastSentAt) {
      const nextAllowedTime =
        lastSentAt.getTime() + resendCooldownMs;

      const remainingMs = nextAllowedTime - Date.now();

      if (remainingMs > 0) {
        return res.status(429).json({
          message:
            "Please wait before requesting another verification email.",
          retryAfterSeconds: Math.ceil(remainingMs / 1000),
        });
      }
    }

    // Keep the previous code in case email delivery fails.
    const previousState = getVerificationSnapshot(user);

    const code = createVerificationCode();
    const codeHash = hashVerificationCode(code);

    user.emailVerificationCodeHash = codeHash;

    user.emailVerificationExpiresAt = new Date(
      Date.now() + verificationCodeLifetimeMs
    );

    user.emailVerificationAttempts = 0;
    user.lastVerificationEmailSentAt = new Date();

    await user.save();

    const emailResult = await sendVerificationEmail(
      user.email,
      user.name,
      code
    );

    if (!emailResult.sent) {
      // Restore the previous valid code instead of leaving
      // the account with a code that was never delivered.
      restoreVerificationSnapshot(user, previousState);

      await user.save();

      return res.status(503).json({
        message: emailDeliveryErrorMessage(emailResult.reason),
      });
    }

    return res.status(200).json({
      message: resendResponseMessage,
    });

  } catch (error) {
    return next(error);
  }
}
