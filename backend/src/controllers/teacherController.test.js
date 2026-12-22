import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.JWT_ACCESS_SECRET = "test-only-signing-secret-with-32-bytes-minimum";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { default: Course },
  { default: Enrollment },
  { default: User },
  { default: RefreshSession },
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("../models/Course.js"),
  import("../models/Enrollment.js"),
  import("../models/User.js"),
  import("../models/RefreshSession.js"),
  import("../config/auth.js"),
]);

const originalMethods = {
  courseFind: Course.find,
  courseFindById: Course.findById,
  courseCountDocuments: Course.countDocuments,
  enrollmentFind: Enrollment.find,
  enrollmentCountDocuments: Enrollment.countDocuments,
  userFindOne: User.findOne,
  userFind: User.find,
  refreshSessionFindOne: RefreshSession.findOne,
};

const users = [];
const courses = [];
const enrollments = [];

let server;
let baseUrl;

const teacherId = "64b000000000000000000001";
const adminId = "64b000000000000000000002";
const studentId = "64b000000000000000000003";
const courseId = "64b000000000000000000010";
const familyId = "teacher-test-family";

function createUser(id, role) {
  const user = {
    _id: id,
    id,
    name: role === "admin" ? "Admin User" : role === "teacher" ? "Teacher User" : "Student User",
    email: `${role}@example.com`,
    role,
    emailVerified: true,
  };
  users.push(user);
  return user;
}

function bearerFor(id) {
  const user = users.find((u) => u._id === id);
  return `Bearer ${signAccessToken({ _id: id, id, role: user?.role || "teacher" }, familyId)}`;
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

before(async () => {
  createUser(teacherId, "teacher");
  createUser(adminId, "admin");
  createUser(studentId, "student");

  courses.push({
    _id: courseId,
    title: "Math 101",
    category: "Mathematics",
    status: "published",
    teacher: teacherId,
    updatedAt: new Date(),
    curriculum: [
      {
        title: "Module 1",
        lessons: [
          { _id: "lesson-1", title: "Lesson 1", status: "published", durationMinutes: 30 },
          { _id: "lesson-2", title: "Lesson 2", status: "draft", durationMinutes: 20 },
        ],
      },
    ],
  });

  enrollments.push({
    _id: "enroll-1",
    student: studentId,
    course: courseId,
    status: "active",
    progressPercent: 50,
    enrolledAt: new Date(),
    completedLessons: ["lesson-1"],
    activityLog: [{ lessonId: "lesson-1", action: "completed", completedAt: new Date() }],
  });

  Course.find = (filter) => {
    let result = courses;
    if (filter.teacher) {
      const teacherIds = filter.teacher.$in || [filter.teacher];
      result = result.filter((c) => teacherIds.includes(c.teacher));
    }
    result = result.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    let skip = 0;
    let limit = result.length;
    const query = {
      populate() { return this; },
      sort() { return this; },
      select() { return this; },
      skip(count) { skip = count; return this; },
      limit(count) { limit = count; return this; },
      then(resolve) {
        resolve(result.slice(skip, skip + limit).map((c) => ({ ...c, toObject: () => ({ ...c }), populate: async () => c })));
      },
    };
    return query;
  };

  Course.countDocuments = async (filter = {}) => {
    return filter.teacher
      ? courses.filter((c) => c.teacher === filter.teacher).length
      : courses.length;
  };

  Course.findById = (id) => {
    const course = courses.find((c) => c._id === id);
    if (!course) return { then: (resolve) => resolve(null) };
    return {
      populate() { return this; },
      then(resolve) { resolve({ ...course, toObject: () => ({ ...course }), populate: async () => course }); },
    };
  };

  const populatedEnrollment = (entry) => {
    const student = users.find((u) => u._id === entry.student);
    const course = courses.find((c) => c._id === entry.course);
    return {
      ...entry,
      student: student
        ? { _id: student._id, name: student.name, email: student.email }
        : entry.student,
      course: course ? { _id: course._id, title: course.title } : entry.course,
      toObject: () => ({ ...entry }),
      populate: async () => entry,
    };
  };

  Enrollment.find = (filter) => {
    let result = enrollments;
    if (filter.course) {
      const courseIds = filter.course.$in || [filter.course];
      result = result.filter((e) => courseIds.includes(e.course));
    }
    if (filter.student) {
      result = result.filter((e) => e.student === filter.student);
    }
    result = result.sort((a, b) => new Date(b.enrolledAt) - new Date(a.enrolledAt));
    const query = {
      populate() { return this; },
      sort() { return this; },
      skip(count) { this.skipCount = count; return this; },
      limit(count) {
        const sliced = result.slice(this.skipCount || 0, (this.skipCount || 0) + count);
        return Promise.resolve(sliced.map(populatedEnrollment));
      },
      then(resolve) {
        resolve(result.map(populatedEnrollment));
      },
    };
    return query;
  };

  Enrollment.countDocuments = async (filter = {}) => {
    let result = enrollments;
    if (filter.course) {
      const courseIds = filter.course.$in || [filter.course];
      result = result.filter((e) => courseIds.includes(e.course));
    }
    return result.length;
  };

  User.findOne = (filter) => {
    const user = users.find(
      (u) => u._id === filter._id && (!filter.role || u.role === filter.role),
    );
    return {
      select() {
        return this;
      },
      then: (resolve) => resolve(user || null),
    };
  };

  User.find = (filter) => {
    let result = users;
    if (filter.role) {
      const roles = filter.role.$in || [filter.role];
      result = result.filter((u) => roles.includes(u.role));
    }
    if (filter._id) {
      result = result.filter((u) => u._id === filter._id);
    }
    const query = {
      select() { return this; },
      then(resolve) {
        resolve(result.map((u) => ({ ...u, toObject: () => ({ ...u }) })));
      },
    };
    return query;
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

  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = server.address();
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  Course.find = originalMethods.courseFind;
  Course.findById = originalMethods.courseFindById;
  Course.countDocuments = originalMethods.courseCountDocuments;
  Enrollment.find = originalMethods.enrollmentFind;
  Enrollment.countDocuments = originalMethods.enrollmentCountDocuments;
  User.findOne = originalMethods.userFindOne;
  User.find = originalMethods.userFind;
  RefreshSession.findOne = originalMethods.refreshSessionFindOne;
  users.length = 0;
  courses.length = 0;
  enrollments.length = 0;
});

test("GET /api/teacher/dashboard returns teacher statistics", async () => {
  const res = await request("/api/teacher/dashboard", { id: teacherId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.ok(body.stats);
  assert.strictEqual(body.stats.totalCourses, 1);
  assert.strictEqual(body.stats.publishedCourses, 1);
  assert.strictEqual(body.stats.draftCourses, 0);
  assert.strictEqual(body.stats.totalEnrolledStudents, 1);
  assert.ok(body.coursePerformance);
  assert.ok(body.recentActivity);
});

test("GET /api/teacher/dashboard requires teacher or admin role", async () => {
  const res = await request("/api/teacher/dashboard", { id: studentId });
  assert.strictEqual(res.status, 403);
});

test("GET /api/teacher/courses lists teacher courses", async () => {
  const res = await request("/api/teacher/courses", { id: teacherId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.ok(body.courses);
  assert.strictEqual(body.courses.length, 1);
  assert.strictEqual(body.courses[0].title, "Math 101");
});

test("GET /api/teacher/students lists enrolled students", async () => {
  const res = await request("/api/teacher/students", { id: teacherId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.ok(body.students);
  assert.ok(body.pagination);
  assert.strictEqual(body.students.length, 1);
  assert.strictEqual(body.students[0].name, "Student User");
});

test("GET /api/teacher/students filters by course", async () => {
  const res = await request(`/api/teacher/students?course=${courseId}`, { id: teacherId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.students.length, 1);
});

test("GET /api/teacher/students returns 404 for invalid course filter", async () => {
  const res = await request("/api/teacher/students?course=invalid", { id: teacherId });
  assert.strictEqual(res.status, 404);
});

test("GET /api/teacher/students filters by status", async () => {
  const res = await request("/api/teacher/students?status=active", { id: teacherId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.students.length, 1);
});

test("GET /api/teacher/students/:studentId returns student details", async () => {
  const res = await request(`/api/teacher/students/${studentId}`, { id: teacherId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.student.name, "Student User");
  assert.ok(body.enrollments);
  assert.strictEqual(body.enrollments.length, 1);
});

test("GET /api/teacher/students/:studentId returns 400 for invalid ID", async () => {
  const res = await request("/api/teacher/students/invalid-id", { id: teacherId });
  assert.strictEqual(res.status, 400);
});

test("GET /api/teacher/students/:studentId returns 404 for non-student", async () => {
  const res = await request(`/api/teacher/students/${teacherId}`, { id: teacherId });
  assert.strictEqual(res.status, 404);
});

test("GET /api/teacher/analytics returns analytics data", async () => {
  const res = await request("/api/teacher/analytics", { id: teacherId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.totalEnrollments, 1);
  assert.ok(body.averageProgress >= 0);
  assert.ok(Array.isArray(body.enrollmentTrends));
  assert.ok(Array.isArray(body.coursePerformance));
  assert.strictEqual(body.coursePerformance[0].title, "Math 101");
});

test("GET /api/teacher/analytics returns empty data for teacher with no courses", async () => {
  const emptyTeacherId = "64b000000000000000000099";
  createUser(emptyTeacherId, "teacher");
  const res = await request("/api/teacher/analytics", { id: emptyTeacherId });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.totalEnrollments, 0);
  assert.strictEqual(body.averageProgress, 0);
  assert.strictEqual(body.coursePerformance.length, 0);
});
