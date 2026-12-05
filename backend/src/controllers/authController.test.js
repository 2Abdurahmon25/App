import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { register } from "./authController.js";

const originalFindOne = User.findOne;
const originalCreate = User.create;

afterEach(() => {
  User.findOne = originalFindOne;
  User.create = originalCreate;
});

async function submit(body) {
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

  await register({ body }, response, (error) => {
    nextError = error;
  });

  return { ...response, nextError };
}

test("rejects missing registration fields", async () => {
  const result = await submit({ name: "Sam", email: "sam@example.com" });

  assert.equal(result.statusCode, 400);
  assert.match(result.data.message, /required/i);
});

test("rejects invalid email addresses", async () => {
  const result = await submit({
    name: "Sam",
    email: "not-an-email",
    password: "examplepassword",
  });

  assert.equal(result.statusCode, 400);
  assert.match(result.data.message, /email/i);
});

test("rejects passwords shorter than eight characters", async () => {
  const result = await submit({
    name: "Sam",
    email: "sam@example.com",
    password: "short",
  });

  assert.equal(result.statusCode, 400);
  assert.match(result.data.message, /8 characters/i);
});

test("returns conflict when the normalized email already exists", async () => {
  User.findOne = async () => ({ email: "sam@example.com" });

  const result = await submit({
    name: "Sam",
    email: " SAM@example.com ",
    password: "examplepassword",
  });

  assert.equal(result.statusCode, 409);
});

test("hashes the password, assigns the student role, and omits the hash from the response", async () => {
  let savedUser;
  User.findOne = async () => null;
  User.create = async (user) => {
    savedUser = user;
    return { id: "user-id", ...user };
  };

  const result = await submit({
    name: " Sam ",
    email: " SAM@example.com ",
    password: "examplepassword",
    role: "admin",
  });

  assert.equal(result.statusCode, 201);
  assert.equal(savedUser.name, "Sam");
  assert.equal(savedUser.email, "sam@example.com");
  assert.equal(savedUser.role, "student");
  assert.notEqual(savedUser.password, "examplepassword");
  assert.equal(await bcrypt.compare("examplepassword", savedUser.password), true);
  assert.equal(Object.hasOwn(result.data.user, "password"), false);
});

test("handles a duplicate-key race as a conflict", async () => {
  User.findOne = async () => null;
  User.create = async () => {
    throw Object.assign(new Error("duplicate key"), { code: 11000 });
  };

  const result = await submit({
    name: "Sam",
    email: "sam@example.com",
    password: "examplepassword",
  });

  assert.equal(result.statusCode, 409);
});
