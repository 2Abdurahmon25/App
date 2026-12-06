import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, test } from "node:test";
import bcrypt from "bcryptjs";
import transporter from "../config/nodemailer.js";
import User from "../models/User.js";
import {
  register,
  resendVerificationEmail,
  verifyEmail,
} from "./authController.js";

const originalFindOne = User.findOne;
const originalCreate = User.create;
const originalUpdateOne = User.updateOne;
const originalSendMail = transporter.sendMail;
const originalEmailUser = process.env.EMAIL_USER;
const originalEmailPass = process.env.EMAIL_PASS;

beforeEach(() => {
  process.env.EMAIL_USER = "sender@example.com";
  process.env.EMAIL_PASS = "test-password";
  transporter.sendMail = async () => ({ accepted: ["recipient@example.com"] });
});

afterEach(() => {
  User.findOne = originalFindOne;
  User.create = originalCreate;
  User.updateOne = originalUpdateOne;
  transporter.sendMail = originalSendMail;
  if (originalEmailUser === undefined) {
    delete process.env.EMAIL_USER;
  } else {
    process.env.EMAIL_USER = originalEmailUser;
  }
  if (originalEmailPass === undefined) {
    delete process.env.EMAIL_PASS;
  } else {
    process.env.EMAIL_PASS = originalEmailPass;
  }
});

async function submit(handler, body) {
  const response = {
    statusCode: 200,
    data: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
  };
  let nextError;

  await handler({ body }, response, (error) => {
    nextError = error;
  });

  return { ...response, nextError };
}

test("rejects missing registration fields", async () => {
  const result = await submit(register, { name: "Sam", email: "sam@example.com" });

  assert.equal(result.statusCode, 400);
  assert.match(result.data.message, /required/i);
});

test("rejects invalid email addresses", async () => {
  const result = await submit(register, {
    name: "Sam",
    email: "not-an-email",
    password: "examplepassword",
  });

  assert.equal(result.statusCode, 400);
  assert.match(result.data.message, /email/i);
});

test("rejects passwords shorter than eight characters", async () => {
  const result = await submit(register, {
    name: "Sam",
    email: "sam@example.com",
    password: "short",
  });

  assert.equal(result.statusCode, 400);
  assert.match(result.data.message, /8 characters/i);
});

test("returns conflict when the normalized email already exists", async () => {
  User.findOne = async () => ({ email: "sam@example.com" });

  const result = await submit(register, {
    name: "Sam",
    email: " SAM@example.com ",
    password: "examplepassword",
  });

  assert.equal(result.statusCode, 409);
});

test("hashes the password, saves a verification code, and emails it", async () => {
  let savedUser;
  let sentMessage;
  User.findOne = async () => null;
  User.create = async (user) => {
    savedUser = user;
    return { id: "user-id", ...user };
  };
  transporter.sendMail = async (message) => {
    sentMessage = message;
    return { accepted: ["sam@example.com"] };
  };

  const result = await submit(register, {
    name: " Sam ",
    email: " SAM@example.com ",
    password: "examplepassword",
    role: "admin",
  });

  assert.equal(result.statusCode, 201);
  assert.equal(result.data.emailSent, true);
  assert.equal(savedUser.name, "Sam");
  assert.equal(savedUser.email, "sam@example.com");
  assert.equal(savedUser.role, "student");
  assert.equal(savedUser.emailVerified, false);
  assert.notEqual(savedUser.password, "examplepassword");
  assert.equal(await bcrypt.compare("examplepassword", savedUser.password), true);
  assert.equal(Object.hasOwn(result.data.user, "password"), false);
  assert.match(sentMessage.text, /\b\d{6}\b/);
  const emailedCode = sentMessage.text.match(/\b\d{6}\b/)[0];
  assert.equal(
    savedUser.emailVerificationCodeHash,
    createHmac("sha256", process.env.EMAIL_PASS).update(emailedCode).digest("hex"),
  );
  assert.ok(savedUser.emailVerificationExpiresAt.getTime() > Date.now());
});

test("handles a duplicate-key race as a conflict", async () => {
  User.findOne = async () => null;
  User.create = async () => {
    throw Object.assign(new Error("duplicate key"), { code: 11000 });
  };

  const result = await submit(register, {
    name: "Sam",
    email: "sam@example.com",
    password: "examplepassword",
  });

  assert.equal(result.statusCode, 409);
});

test("verifies the matching unexpired code and clears it", async () => {
  const code = "004207";
  let update;
  User.findOne = () => ({
    select: async () => ({
      _id: "user-id",
      emailVerificationCodeHash: createHmac("sha256", process.env.EMAIL_PASS).update(code).digest("hex"),
      emailVerificationExpiresAt: new Date(Date.now() + 60_000),
    }),
  });
  User.updateOne = async (...args) => {
    update = args;
    return { modifiedCount: 1 };
  };

  const result = await submit(verifyEmail, { email: "SAM@example.com", code });

  assert.equal(result.statusCode, 200);
  assert.equal(update[0]._id, "user-id");
  assert.equal(update[1].$set.emailVerified, true);
  assert.equal(Object.hasOwn(update[1].$unset, "emailVerificationCodeHash"), true);
});

test("rejects an incorrect verification code", async () => {
  User.findOne = () => ({
    select: async () => ({
      _id: "user-id",
      emailVerificationCodeHash: createHmac("sha256", process.env.EMAIL_PASS)
        .update("111111")
        .digest("hex"),
      emailVerificationExpiresAt: new Date(Date.now() + 60_000),
    }),
  });

  const result = await submit(verifyEmail, {
    email: "sam@example.com",
    code: "222222",
  });

  assert.equal(result.statusCode, 400);
});

test("resends a fresh code to an unverified account", async () => {
  let saved = false;
  let sentMessage;
  User.findOne = async () => ({
    save: async () => {
      saved = true;
    },
  });
  transporter.sendMail = async (message) => {
    sentMessage = message;
    return { accepted: ["sam@example.com"] };
  };

  const result = await submit(resendVerificationEmail, { email: "sam@example.com" });

  assert.equal(result.statusCode, 200);
  assert.equal(saved, true);
  assert.match(sentMessage.text, /\b\d{6}\b/);
});

test("reports Gmail authentication failures when resending a code", async () => {
  User.findOne = async () => ({
    save: async () => {},
  });
  transporter.sendMail = async () => {
    throw Object.assign(new Error("authentication rejected"), {
      code: "EAUTH",
      responseCode: 535,
      command: "AUTH PLAIN",
    });
  };

  const result = await submit(resendVerificationEmail, { email: "sam@example.com" });

  assert.equal(result.statusCode, 503);
  assert.match(result.data.message, /Google App Password/i);
});
