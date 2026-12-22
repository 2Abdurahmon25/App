import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.JWT_ACCESS_SECRET = "test-only-signing-secret-with-32-bytes-minimum";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { default: User },
  { default: Course },
  { default: Enrollment },
  { default: RefreshSession },
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("../models/User.js"),
  import("../models/Course.js"),
  import("../models/Enrollment.js"),
  import("../models/RefreshSession.js"),
  import("../config/auth.js"),
]);

const originalMethods = {
  userCountDocuments: User.countDocuments,
  userFind: User.find,
  userFindById: User.findById,
  courseCountDocuments: Course.countDocuments,
  courseFind: Course.find,
  courseFindById: Course.findById,
  courseAggregate: Course.aggregate,
  enrollmentCountDocuments: Enrollment.countDocuments,
  refreshSessionUpdateMany: RefreshSession.updateMany,
  refreshSessionFindOne: RefreshSession.findOne,
};

const users = [];
const courses = [];
const enrollments = [];
const revokedSessions = [];

let server;
let baseUrl;

const adminId = "64a000000000000000000001";
const teacherId = "64a000000000000000000002";
const studentId = "64a000000000000000000003";
const courseId = "64a000000000000000000010";
const familyId = "admin-test-family";

function createUser(id, role) {
  const user = {
    _id: id,
    id,
    name: role === "admin" ? "Admin User" : role === "teacher" ? "Teacher User" : "Student User",
    email: `${role}@example.com`,
    role,
    emailVerified: true,
    createdAt: new Date(),
  };
  users.push(user);
  return user;
}

function bearerFor(id) {
  const user = users.find((u) => u._id === id);
  return `Bearer ${signAccessToken({ _id: id, id, role: user?.role || "admin" }, familyId)}`;
}

async function request(path, { method = "GET", id, body } = {}) {
  const headers = {};
  let requestBody;
  if (id) headers.Authorization = bearerFor(id);
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }
  return fetch(`http://127.0.0.1:${baseUrl.port}${path}`, {
    method,
    headers,
    ...(requestBody !== undefined ? { body: requestBody } : {}),
  });
}

function getSearchRegex(value) {
  const search = typeof value === "string" ? value.trim() : "";
  if (!search) return null;
  return new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

before(async () => {
  createUser(adminId, "admin");
  createUser(teacherId, "teacher");
  createUser(studentId, "student");

  courses.push({
    _id: courseId,
    title: "Math 101",
    category: "Mathematics",
    status: "published",
    teacher: teacherId,
    updatedAt: new Date(),
  });

  enrollments.push({
    _id: "enroll-1",
    student: studentId,
    course: courseId,
    status: "active",
    progressPercent: 50,
    enrolledAt: new Date(),
  });

  User.countDocuments = async (filter = {}) => {
    let result = users;
    if (filter.role) {
      const roles = filter.role.$in || [filter.role];
      result = result.filter((u) => roles.includes(u.role));
    }
    if (filter.$or) {
      const search = getSearchRegex(filter.$or[0]?.name || filter.$or[0]?.email || "");
      if (search) {
        result = result.filter((u) => search.test(u.name || "") || search.test(u.email || ""));
      }
    }
    return result.length;
  };

  User.find = (filter) => {
    let result = users;
    if (filter.role) {
      const roles = filter.role.$in || [filter.role];
      result = result.filter((u) => roles.includes(u.role));
    }
    if (filter.$or) {
      const search = getSearchRegex(filter.$or[0]?.name || filter.$or[0]?.email || "");
      if (search) {
        result = result.filter((u) => search.test(u.name || "") || search.test(u.email || ""));
      }
    }
    result = result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const query = {
      select() { return this; },
      sort() { return this; },
      skip(count) { this.skipCount = count; return this; },
      limit(count) {
        const sliced = result.slice(this.skipCount || 0, (this.skipCount || 0) + count);
        return Promise.resolve(sliced.map((u) => ({ ...u, toObject: () => ({ ...u }) })));
      },
      then(resolve) {
        resolve(result.map((u) => ({ ...u, toObject: () => ({ ...u }) })));
      },
    };
    return query;
  };

  User.findById = (id) => {
    const user = users.find((u) => u._id === id || u.id === id);
    if (!user) return { then: (resolve) => resolve(null) };
    return {
      select() { return this; },
      then(resolve) { resolve({ ...user, toObject: () => ({ ...user }), save: async () => user }); },
    };
  };

  Course.countDocuments = async (filter = {}) => {
    let result = courses;
    if (filter.status) result = result.filter((c) => c.status === filter.status);
    if (filter.$or) {
      const search = getSearchRegex(filter.$or[0]?.title || filter.$or[0]?.category || "");
      if (search) {
        result = result.filter((c) => search.test(c.title || "") || search.test(c.category || ""));
      }
    }
    return result.length;
  };

  Course.find = (filter) => {
    let result = courses;
    if (filter.status) result = result.filter((c) => c.status === filter.status);
    if (filter.$or) {
      const search = getSearchRegex(filter.$or[0]?.title || filter.$or[0]?.category || "");
      if (search) {
        result = result.filter((c) => search.test(c.title || "") || search.test(c.category || ""));
      }
    }
    result = result.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    const query = {
      select() { return this; },
      populate() { return this; },
      sort() { return this; },
      skip(count) { this.skipCount = count; return this; },
      limit(count) {
        const sliced = result.slice(this.skipCount || 0, (this.skipCount || 0) + count);
        return Promise.resolve(sliced.map((c) => ({ ...c, toObject: () => ({ ...c }), populate: async () => c })));
      },
      then(resolve) {
        resolve(result.map((c) => ({ ...c, toObject: () => ({ ...c }), populate: async () => c })));
      },
    };
    return query;
  };

  Course.findById = (id) => {
    const course = courses.find((c) => c._id === id);
    if (!course) return { then: (resolve) => resolve(null) };
    return {
      select() { return this; },
      populate() { return this; },
      then(resolve) { resolve({ ...course, toObject: () => ({ ...course }), save: async () => course, populate: async () => course }); },
    };
  };

  Course.aggregate = async (pipeline) => {
    const match = pipeline.find((stage) => stage.$match)?.$match || {};
    const group = pipeline.find((stage) => stage.$group);
    if (group && match.teacher?.$in) {
      const counts = {};
      for (const course of courses) {
        if (match.teacher.$in.includes(course.teacher)) {
          counts[course.teacher] = (counts[course.teacher] || 0) + 1;
        }
      }
      return Object.entries(counts).map(([teacher, courseCount]) => ({ _id: teacher, courseCount }));
    }
    return [];
  };

  Enrollment.countDocuments = async (filter = {}) => {
    let result = enrollments;
    if (filter.course) {
      const courseIds = filter.course.$in || [filter.course];
      result = result.filter((e) => courseIds.includes(e.course));
    }
    return result.length;
  };

  RefreshSession.findOne = (filter) => ({
    select: () => ({
      lean: async () => ({
        _id: "session-1",
        user: filter.user,
        familyId: filter.familyId,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 100000),
      }),
    }),
  });

  RefreshSession.updateMany = async (filter, update) => {
    revokedSessions.push({ filter, update });
    return { modifiedCount: 1 };
  };

  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = server.address();
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  User.countDocuments = originalMethods.userCountDocuments;
  User.find = originalMethods.userFind;
  User.findById = originalMethods.userFindById;
  Course.countDocuments = originalMethods.courseCountDocuments;
  Course.find = originalMethods.courseFind;
  Course.findById = originalMethods.courseFindById;
  Course.aggregate = originalMethods.courseAggregate;
  Enrollment.countDocuments = originalMethods.enrollmentCountDocuments;
  RefreshSession.updateMany = originalMethods.refreshSessionUpdateMany;
  RefreshSession.findOne = originalMethods.refreshSessionFindOne;
  users.length = 0;
  courses.length = 0;
  enrollments.length = 0;
  revokedSessions.length = 0;
});

test("GET /api/admin/dashboard returns platform statistics", async () => {
  const res = await request("/api/admin/dashboard", { id: adminId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.ok(body.stats);
  assert.strictEqual(body.stats.totalUsers, 3);
  assert.strictEqual(body.stats.totalStudents, 1);
  assert.strictEqual(body.stats.totalTeachers, 1);
  assert.strictEqual(body.stats.totalCourses, 1);
  assert.strictEqual(body.stats.publishedCourses, 1);
  assert.strictEqual(body.stats.draftCourses, 0);
  assert.strictEqual(body.stats.totalEnrollments, 1);
});

test("GET /api/admin/dashboard requires admin role", async () => {
  const res = await request("/api/admin/dashboard", { id: teacherId });
  assert.strictEqual(res.status, 403);
});

test("GET /api/admin/users lists users with pagination", async () => {
  const res = await request("/api/admin/users", { id: adminId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.ok(body.users);
  assert.ok(body.pagination);
  assert.strictEqual(body.users.length, 3);
});

test("GET /api/admin/users filters by role", async () => {
  const res = await request("/api/admin/users?role=teacher", { id: adminId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.users.length, 1);
  assert.strictEqual(body.users[0].role, "teacher");
});

test("GET /api/admin/users rejects invalid role", async () => {
  const res = await request("/api/admin/users?role=invalid", { id: adminId });
  assert.strictEqual(res.status, 400);
});

test("GET /api/admin/teachers lists teachers with course counts", async () => {
  const res = await request("/api/admin/teachers", { id: adminId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.ok(body.teachers);
  assert.ok(body.pagination);
  assert.strictEqual(body.teachers.length, 1);
  assert.strictEqual(body.teachers[0].courseCount, 1);
});

test("GET /api/admin/courses lists courses with pagination", async () => {
  const res = await request("/api/admin/courses", { id: adminId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.ok(body.courses);
  assert.ok(body.pagination);
  assert.strictEqual(body.courses.length, 1);
});

test("GET /api/admin/courses filters by status", async () => {
  const res = await request("/api/admin/courses?status=draft", { id: adminId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.courses.length, 0);
});

test("GET /api/admin/courses rejects invalid status", async () => {
  const res = await request("/api/admin/courses?status=archived", { id: adminId });
  assert.strictEqual(res.status, 400);
});

test("PATCH /api/admin/users/:userId/role updates a user role", async () => {
  const res = await request(`/api/admin/users/${teacherId}/role`, {
    id: adminId,
    method: "PATCH",
    body: { role: "student" },
  });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.user.role, "student");
  assert.strictEqual(revokedSessions.length, 1);
  assert.strictEqual(revokedSessions[0].filter.user, teacherId);
});

test("PATCH /api/admin/users/:userId/role rejects invalid role", async () => {
  const res = await request(`/api/admin/users/${teacherId}/role`, {
    id: adminId,
    method: "PATCH",
    body: { role: "admin" },
  });
  assert.strictEqual(res.status, 400);
});

test("PATCH /api/admin/users/:userId/role rejects self-update", async () => {
  const res = await request(`/api/admin/users/${adminId}/role`, {
    id: adminId,
    method: "PATCH",
    body: { role: "teacher" },
  });
  assert.strictEqual(res.status, 403);
});

test("PATCH /api/admin/users/:userId/role rejects admin role change", async () => {
  const res = await request(`/api/admin/users/${adminId}/role`, {
    id: adminId,
    method: "PATCH",
    body: { role: "teacher" },
  });
  assert.strictEqual(res.status, 403);
});

test("PATCH /api/admin/courses/:courseId/status publishes a course", async () => {
  courses[0].status = "draft";
  const res = await request(`/api/admin/courses/${courseId}/status`, {
    id: adminId,
    method: "PATCH",
    body: { status: "published" },
  });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.course.status, "published");
});

test("PATCH /api/admin/courses/:courseId/status rejects invalid status", async () => {
  const res = await request(`/api/admin/courses/${courseId}/status`, {
    id: adminId,
    method: "PATCH",
    body: { status: "archived" },
  });
  assert.strictEqual(res.status, 400);
});

test("PATCH /api/admin/courses/:courseId/status returns 404 for missing course", async () => {
  const res = await request("/api/admin/courses/000000000000000000000000/status", {
    id: adminId,
    method: "PATCH",
    body: { status: "published" },
  });
  assert.strictEqual(res.status, 404);
});
