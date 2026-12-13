import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.JWT_ACCESS_SECRET = "test-only-signing-secret-with-32-bytes-minimum";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { default: Course },
  { default: User },
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("../models/Course.js"),
  import("../models/User.js"),
  import("../config/auth.js"),
]);

const adminId = "64b000000000000000000101";
const secondAdminId = "64b000000000000000000102";
const teacherId = "64b000000000000000000103";
const studentId = "64b000000000000000000104";
const courseId = "64b000000000000000000105";
const familyId = "admin-endpoint-test-family";
const users = new Map();
const courses = new Map();
const originalMethods = {
  userFindById: User.findById,
  courseFindById: Course.findById,
};
let server;
let baseUrl;

function queryResult(getValue) {
  return {
    select() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve().then(getValue).then(resolve, reject);
    },
  };
}

function createUser(id, role) {
  const user = {
    _id: id,
    id,
    name: `${role} user`,
    email: `${role}-${id.slice(-2)}@example.com`,
    role,
    emailVerified: true,
    refreshTokens: [{
      familyId,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    }],
    async save() {
      return this;
    },
  };
  users.set(id, user);
  return user;
}

function bearerFor(id) {
  return `Bearer ${signAccessToken(users.get(id), familyId)}`;
}

async function patch(path, body, id) {
  return fetch(`${baseUrl}${path}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...(id ? { Authorization: bearerFor(id) } : {}),
    },
    body: JSON.stringify(body),
  });
}

function resetFixtures() {
  users.clear();
  courses.clear();
  createUser(adminId, "admin");
  createUser(secondAdminId, "admin");
  createUser(teacherId, "teacher");
  createUser(studentId, "student");
  courses.set(courseId, {
    _id: courseId,
    title: "Test course",
    teacher: teacherId,
    status: "draft",
    async save() {
      return this;
    },
  });
}

before(async () => {
  User.findById = (id) => queryResult(() => users.get(String(id)) || null);
  Course.findById = (id) => queryResult(() => courses.get(String(id)) || null);
  resetFixtures();
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  User.findById = originalMethods.userFindById;
  Course.findById = originalMethods.courseFindById;
});

test("admin role endpoint validates requests and protects admin accounts", async () => {
  resetFixtures();

  assert.equal((await patch(
    `/api/admin/users/${studentId}/role`,
    { role: "teacher" },
  )).status, 401);
  assert.equal((await patch(
    `/api/admin/users/${studentId}/role`,
    { role: "teacher" },
    teacherId,
  )).status, 403);
  assert.equal((await patch(
    "/api/admin/users/not-an-object-id/role",
    { role: "teacher" },
    adminId,
  )).status, 400);
  assert.equal((await patch(
    `/api/admin/users/${studentId}/role`,
    { role: "admin" },
    adminId,
  )).status, 400);
  assert.equal((await patch(
    `/api/admin/users/${adminId}/role`,
    { role: "teacher" },
    adminId,
  )).status, 403);
  assert.equal((await patch(
    `/api/admin/users/${secondAdminId}/role`,
    { role: "teacher" },
    adminId,
  )).status, 403);
  assert.equal((await patch(
    "/api/admin/users/64b000000000000000000199/role",
    { role: "teacher" },
    adminId,
  )).status, 404);

  const response = await patch(
    `/api/admin/users/${studentId}/role`,
    { role: "teacher" },
    adminId,
  );
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.user.id, studentId);
  assert.equal(data.user.role, "teacher");
  assert.equal(users.get(studentId).role, "teacher");
  assert.equal(Object.hasOwn(data.user, "password"), false);
});

test("admin course status endpoint validates authorization and updates publication", async () => {
  resetFixtures();

  assert.equal((await patch(
    `/api/admin/courses/${courseId}/status`,
    { status: "published" },
  )).status, 401);
  assert.equal((await patch(
    `/api/admin/courses/${courseId}/status`,
    { status: "published" },
    teacherId,
  )).status, 403);
  assert.equal((await patch(
    "/api/admin/courses/not-an-object-id/status",
    { status: "published" },
    adminId,
  )).status, 400);
  assert.equal((await patch(
    `/api/admin/courses/${courseId}/status`,
    { status: "archived" },
    adminId,
  )).status, 400);
  assert.equal((await patch(
    "/api/admin/courses/64b000000000000000000199/status",
    { status: "published" },
    adminId,
  )).status, 404);

  const published = await patch(
    `/api/admin/courses/${courseId}/status`,
    { status: "published" },
    adminId,
  );
  assert.equal(published.status, 200);
  assert.equal((await published.json()).course.status, "published");
  assert.equal(courses.get(courseId).status, "published");

  const unpublished = await patch(
    `/api/admin/courses/${courseId}/status`,
    { status: "draft" },
    adminId,
  );
  assert.equal(unpublished.status, 200);
  assert.equal((await unpublished.json()).course.status, "draft");
});
