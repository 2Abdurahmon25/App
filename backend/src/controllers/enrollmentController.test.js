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
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("../models/Course.js"),
  import("../models/Enrollment.js"),
  import("../models/User.js"),
  import("../config/auth.js"),
]);

const studentAId = "64c000000000000000000001";
const studentBId = "64c000000000000000000002";
const teacherId = "64c000000000000000000003";
const courseAId = "64c000000000000000000010";
const courseBId = "64c000000000000000000011";
const draftCourseId = "64c000000000000000000012";
const missingCourseId = "64c000000000000000000099";
const familyId = "test-enrollment-session";

const users = new Map();
const courses = new Map();
const enrollments = [];

const originalMethods = {
  userFindById: User.findById,
  courseFindById: Course.findById,
  enrollmentFindOne: Enrollment.findOne,
  enrollmentFind: Enrollment.find,
  enrollmentCreate: Enrollment.create,
};

let server;
let baseUrl;

function createUser(id, role, name) {
  const user = {
    _id: id,
    id,
    name,
    email: `${name}@example.com`,
    role,
    emailVerified: true,
    refreshTokens: [{
      familyId,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    }],
  };
  users.set(id, user);
  return user;
}

function bearerFor(id) {
  return `Bearer ${signAccessToken(users.get(id), familyId)}`;
}

async function request(path, { method = "GET", id } = {}) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(id ? { Authorization: bearerFor(id) } : {}),
    },
  });
}

before(async () => {
  createUser(studentAId, "student", "studentA");
  createUser(studentBId, "student", "studentB");
  createUser(teacherId, "teacher", "teacher");

  courses.set(courseAId, {
    _id: courseAId,
    title: "Web Dasturlash",
    description: "HTML, CSS va JavaScript asoslari",
    category: "Dasturlash",
    teacher: teacherId,
  });
  courses.set(courseBId, {
    _id: courseBId,
    title: "UI/UX Dizayn",
    description: "Interfeys dizayni asoslari",
    category: "Dizayn",
    teacher: teacherId,
  });
  courses.set(draftCourseId, {
    _id: draftCourseId,
    title: "Draft course",
    description: "Not available for enrollment.",
    category: "Dasturlash",
    teacher: teacherId,
    status: "draft",
  });

  User.findById = (id) => ({
    select() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(users.get(String(id)) || null).then(resolve, reject);
    },
  });

  Course.findById = async (id) => courses.get(String(id)) || null;

  Enrollment.findOne = async (filter) =>
    enrollments.find(
      (entry) =>
        entry.student === String(filter.student) &&
        entry.course === String(filter.course),
    ) || null;

  Enrollment.find = (filter) => {
    const matched = enrollments.filter(
      (entry) => entry.student === String(filter.student),
    );
    return {
      populate() {
        return {
          sort() {
            const populated = [...matched]
              .sort((a, b) => b.enrolledAt.getTime() - a.enrolledAt.getTime())
              .map((entry) => ({
                ...entry,
                course: courses.get(entry.course) || null,
              }));
            return Promise.resolve(populated);
          },
        };
      },
    };
  };

  Enrollment.create = async (data) => {
    const duplicate = enrollments.some(
      (entry) =>
        entry.student === String(data.student) &&
        entry.course === String(data.course),
    );
    if (duplicate) {
      const error = new Error("Duplicate key");
      error.code = 11000;
      throw error;
    }

    const record = {
      _id: `64c00000000000000000010${enrollments.length + 1}`,
      student: String(data.student),
      course: String(data.course),
      status: data.status || "active",
      enrolledAt: new Date(),
    };
    enrollments.push(record);
    return record;
  };

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  User.findById = originalMethods.userFindById;
  Course.findById = originalMethods.courseFindById;
  Enrollment.findOne = originalMethods.enrollmentFindOne;
  Enrollment.find = originalMethods.enrollmentFind;
  Enrollment.create = originalMethods.enrollmentCreate;

  await new Promise((resolve) => server.close(resolve));
});

test("enrollment schema enforces required fields and unique compound index", () => {
  const missingDoc = new Enrollment({});
  const validationError = missingDoc.validateSync();

  assert.ok(validationError.errors.student);
  assert.ok(validationError.errors.course);

  const validDoc = new Enrollment({
    student: studentAId,
    course: courseAId,
  });
  assert.equal(validDoc.validateSync(), undefined);
  assert.equal(validDoc.status, "active");
  assert.ok(validDoc.enrolledAt instanceof Date);

  const indexes = Enrollment.schema.indexes();
  const hasUniqueCompoundIndex = indexes.some(
    ([fields, options]) =>
      fields.student === 1 &&
      fields.course === 1 &&
      options?.unique === true,
  );
  assert.equal(hasUniqueCompoundIndex, true);
});

test("unauthenticated users and non-students cannot access enrollment endpoints", async () => {
  const unauthEnroll = await request(`/api/enrollments/${courseAId}`, {
    method: "POST",
  });
  assert.equal(unauthEnroll.status, 401);

  const unauthMy = await request("/api/enrollments/my");
  assert.equal(unauthMy.status, 401);

  const unauthStatus = await request(`/api/enrollments/${courseAId}/status`);
  assert.equal(unauthStatus.status, 401);

  const teacherEnroll = await request(`/api/enrollments/${courseAId}`, {
    method: "POST",
    id: teacherId,
  });
  assert.equal(teacherEnroll.status, 403);
});

test("enrollment fails for invalid or nonexistent courses", async () => {
  const invalidIdRes = await request("/api/enrollments/not-an-object-id", {
    method: "POST",
    id: studentAId,
  });
  assert.equal(invalidIdRes.status, 400);

  const missingCourseRes = await request(`/api/enrollments/${missingCourseId}`, {
    method: "POST",
    id: studentAId,
  });
  assert.equal(missingCourseRes.status, 404);

  const missingStatusRes = await request(
    `/api/enrollments/${missingCourseId}/status`,
    { id: studentAId },
  );
  assert.equal(missingStatusRes.status, 404);
});

test("students cannot enroll in or check enrollment for unpublished drafts", async () => {
  const enrollDraft = await request(`/api/enrollments/${draftCourseId}`, {
    method: "POST",
    id: studentAId,
  });
  assert.equal(enrollDraft.status, 404);

  const checkDraftStatus = await request(
    `/api/enrollments/${draftCourseId}/status`,
    { id: studentAId },
  );
  assert.equal(checkDraftStatus.status, 404);
  assert.equal(enrollments.length, 0);
});

test("student can enroll, status updates, duplicates are rejected, and students only see their own enrollments", async () => {
  const beforeStatusRes = await request(`/api/enrollments/${courseAId}/status`, {
    id: studentAId,
  });
  assert.equal(beforeStatusRes.status, 200);
  assert.equal((await beforeStatusRes.json()).enrolled, false);

  const enrollRes = await request(`/api/enrollments/${courseAId}`, {
    method: "POST",
    id: studentAId,
  });
  assert.equal(enrollRes.status, 201);
  const enrollBody = await enrollRes.json();
  assert.equal(enrollBody.enrollment.student, studentAId);
  assert.equal(enrollBody.enrollment.course, courseAId);
  assert.equal(enrollBody.enrollment.status, "active");

  const afterStatusRes = await request(`/api/enrollments/${courseAId}/status`, {
    id: studentAId,
  });
  assert.equal(afterStatusRes.status, 200);
  const afterStatusBody = await afterStatusRes.json();
  assert.equal(afterStatusBody.enrolled, true);
  assert.equal(afterStatusBody.enrollment._id, enrollBody.enrollment._id);

  const duplicateRes = await request(`/api/enrollments/${courseAId}`, {
    method: "POST",
    id: studentAId,
  });
  assert.equal(duplicateRes.status, 409);

  // Student B enrolls in course B; Student A and Student B remain isolated
  const studentBEnrollRes = await request(`/api/enrollments/${courseBId}`, {
    method: "POST",
    id: studentBId,
  });
  assert.equal(studentBEnrollRes.status, 201);

  const studentBStatusForCourseA = await request(
    `/api/enrollments/${courseAId}/status`,
    { id: studentBId },
  );
  assert.equal(studentBStatusForCourseA.status, 200);
  assert.equal((await studentBStatusForCourseA.json()).enrolled, false);

  const studentAMyRes = await request("/api/enrollments/my", { id: studentAId });
  assert.equal(studentAMyRes.status, 200);
  const studentAMyBody = await studentAMyRes.json();
  assert.equal(studentAMyBody.enrollments.length, 1);
  assert.equal(studentAMyBody.enrollments[0].course._id, courseAId);
  assert.equal(studentAMyBody.enrollments[0].course.title, "Web Dasturlash");

  const studentBMyRes = await request("/api/enrollments/my", { id: studentBId });
  assert.equal(studentBMyRes.status, 200);
  const studentBMyBody = await studentBMyRes.json();
  assert.equal(studentBMyBody.enrollments.length, 1);
  assert.equal(studentBMyBody.enrollments[0].course._id, courseBId);
});
