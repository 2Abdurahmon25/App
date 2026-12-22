import assert from "node:assert/strict";
import test, { after, before, beforeEach } from "node:test";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import app from "../../src/app.js";
import { signAccessToken } from "../../src/config/auth.js";
import { detectTransactionSupport } from "../../src/config/db.js";
import Course from "../../src/models/Course.js";
import Enrollment from "../../src/models/Enrollment.js";
import { Quiz, QuizAttempt } from "../../src/models/Learning.js";
import SparkTransaction from "../../src/models/SparkTransaction.js";
import User from "../../src/models/User.js";
import { ensureQuizAttemptIndexes } from "../../src/services/quizAttemptIndexes.js";
import { withTransaction } from "../../src/utils/withTransaction.js";

let replSet;
let server;
let baseUrl;

before(async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || "integration_test_jwt_secret_32_chars_min";
  process.env.JWT_REFRESH_SECRET =
    process.env.JWT_REFRESH_SECRET || "integration_test_refresh_secret_32_chars";
  process.env.CLIENT_ORIGIN = "http://localhost:5173";

  const uri = process.env.MONGODB_TEST_URI?.trim();
  if (uri) {
    await mongoose.connect(uri);
  } else {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
  }

  await Promise.all([
    User.init(),
    Enrollment.init(),
    SparkTransaction.init(),
    ensureQuizAttemptIndexes(),
  ]);
  await detectTransactionSupport();

  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Course.deleteMany({}),
    Enrollment.deleteMany({}),
    Quiz.deleteMany({}),
    QuizAttempt.deleteMany({}),
    SparkTransaction.deleteMany({}),
  ]);
});

async function createUserAndToken({ name = "Student", email, role = "student", sparksBalance = 0, hintTokens = 0 }) {
  const user = await User.create({
    name,
    email,
    password: "hashed_password_placeholder",
    role,
    emailVerified: true,
    sparksBalance,
    hintTokens,
  });
  const token = signAccessToken(user);
  return { user, token };
}

async function api(path, { method = "GET", token, body } = {}) {
  const headers = {
    Origin: "http://localhost:5173",
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test("GET /api/health returns connected and transactionsSupported", async () => {
  const { status, data } = await api("/api/health");
  assert.equal(status, 200);
  assert.equal(data.ok, true);
  assert.equal(data.database, "connected");
  assert.equal(data.transactionsSupported, true);
  assert.deepEqual(Object.keys(data).sort(), ["database", "ok", "transactionsSupported"]);
});

test("concurrent enrollment creates exactly 1 record and second returns 409", async () => {
  const { user: teacher } = await createUserAndToken({ email: "t1@test.local", role: "teacher" });
  const { token } = await createUserAndToken({ email: "s1@test.local" });
  const course = await Course.create({
    title: "Concurrency 101",
    description: "Test course",
    teacher: teacher._id,
    status: "published",
  });

  const [r1, r2] = await Promise.all([
    api("/api/enrollments", { method: "POST", token, body: { courseId: String(course._id) } }),
    api("/api/enrollments", { method: "POST", token, body: { courseId: String(course._id) } }),
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);
  assert.equal(await Enrollment.countDocuments({ course: course._id }), 1);
});

test("duplicate active QuizAttempt is blocked by unique partial index", async () => {
  const { user: teacher } = await createUserAndToken({ email: "t2@test.local", role: "teacher" });
  const { user: student } = await createUserAndToken({ email: "s2@test.local" });
  const course = await Course.create({
    title: "Quiz Index Course",
    description: "Test",
    teacher: teacher._id,
    status: "published",
  });
  const quiz = await Quiz.create({
    course: course._id,
    teacher: teacher._id,
    title: "Quiz 1",
    questions: [{ type: "single", text: "Q1", options: [{ text: "A", isCorrect: true }, { text: "B", isCorrect: false }] }],
  });

  await QuizAttempt.create({
    student: student._id,
    course: course._id,
    quiz: quiz._id,
    status: "active",
    expiresAt: new Date(Date.now() + 60000),
  });

  await assert.rejects(
    QuizAttempt.create({
      student: student._id,
      course: course._id,
      quiz: quiz._id,
      status: "active",
      expiresAt: new Date(Date.now() + 60000),
    }),
    (err) => err?.code === 11000,
  );
});

test("concurrent store purchase with exact balance succeeds ONCE and never goes negative", async () => {
  const { user, token } = await createUserAndToken({
    email: "buyer@test.local",
    sparksBalance: 15,
  });

  const [r1, r2] = await Promise.all([
    api("/api/store/purchase", { method: "POST", token, body: { itemId: "hint_token" } }),
    api("/api/store/purchase", { method: "POST", token, body: { itemId: "hint_token" } }),
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 400]);

  const updated = await User.findById(user._id).lean();
  assert.ok(updated.sparksBalance >= 0);
  assert.equal(updated.sparksBalance, 0);
});

test("concurrent quiz hint for same question charges at most 1 token and never leaks answer keys", async () => {
  const { user: teacher } = await createUserAndToken({ email: "t3@test.local", role: "teacher" });
  const { user: student, token } = await createUserAndToken({
    email: "s3@test.local",
    hintTokens: 2,
  });
  const course = await Course.create({
    title: "Hint Course",
    description: "Test",
    teacher: teacher._id,
    status: "published",
  });
  await Enrollment.create({ student: student._id, course: course._id });
  const quiz = await Quiz.create({
    course: course._id,
    teacher: teacher._id,
    title: "Hint Quiz",
    questions: [
      {
        type: "single",
        text: "What is 2+2?",
        hint: "Think of two pairs.",
        options: [
          { text: "4", isCorrect: true },
          { text: "5", isCorrect: false },
        ],
      },
    ],
  });
  const questionId = String(quiz.questions[0]._id);

  const [r1, r2] = await Promise.all([
    api(`/api/learning/courses/${course._id}/quizzes/${quiz._id}/hint`, {
      method: "POST",
      token,
      body: { questionId },
    }),
    api(`/api/learning/courses/${course._id}/quizzes/${quiz._id}/hint`, {
      method: "POST",
      token,
      body: { questionId },
    }),
  ]);

  assert.equal(r1.status, 200);
  assert.equal(r2.status, 200);
  assert.equal(r1.data.hint, "Think of two pairs.");
  assert.equal(r1.data.isCorrect, undefined);

  const updated = await User.findById(student._id).lean();
  assert.ok(updated.hintTokens >= 1, "Should charge at most 1 token");
});

test("failed transaction rolls back cleanly", async () => {
  const { user } = await createUserAndToken({ email: "tx@test.local", sparksBalance: 50 });

  await assert.rejects(
    withTransaction(async (session) => {
      await User.updateOne({ _id: user._id }, { $inc: { sparksBalance: -20 } }, { session });
      throw new Error("Simulated failure");
    }),
    /Simulated failure/,
  );

  const afterTx = await User.findById(user._id).lean();
  assert.equal(afterTx.sparksBalance, 50);
});

test("GET /api/leaderboard returns zero private fields", async () => {
  await createUserAndToken({
    name: "Leader",
    email: "leader@test.local",
    sparksBalance: 100,
  });

  const { status, data } = await api("/api/leaderboard");
  assert.equal(status, 200);
  const list = data.leaderboard || data.entries;
  assert.ok(Array.isArray(list));
  assert.equal(list.length, 1);
  const entry = list[0];
  assert.equal(entry.email, undefined);
  assert.equal(entry.password, undefined);
  assert.equal(entry.sparksBalance, undefined);
});
