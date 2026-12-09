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
  enrollmentFindOneAndUpdate: Enrollment.findOneAndUpdate,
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

async function request(path, { method = "GET", id, body } = {}) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(id ? { Authorization: bearerFor(id) } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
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
    curriculum: [
      {
        _id: "64c000000000000000000020",
        title: "Kirish",
        lessons: [
          {
            _id: "64c000000000000000000021",
            title: "Tanishuv",
            description: "Kurs haqida",
            content: "Kurs tuzilmasi.",
            duration: 10,
          },
        ],
      },
    ],
  });
  courses.set(courseBId, {
    _id: courseBId,
    title: "UI/UX Dizayn",
    description: "Interfeys dizayni asoslari",
    category: "Dizayn",
    teacher: teacherId,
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
      completedLessons: [],
      lastLessonId: null,
      lastAccessedAt: null,
    };
    enrollments.push(record);
    return record;
  };

  Enrollment.findOneAndUpdate = async (filter, update) => {
    const record = enrollments.find(
      (entry) =>
        String(entry._id) === String(filter._id) &&
        entry.student === String(filter.student),
    );
    if (!record) return null;

    if (update.$set) Object.assign(record, update.$set);
    if (update.$addToSet?.completedLessons) {
      if (!record.completedLessons.some((id) => String(id) === String(update.$addToSet.completedLessons))) {
        record.completedLessons.push(update.$addToSet.completedLessons);
      }
    }
    if (update.$pull?.completedLessons) {
      record.completedLessons = record.completedLessons.filter(
        (id) => String(id) !== String(update.$pull.completedLessons),
      );
    }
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
  Enrollment.findOneAndUpdate = originalMethods.enrollmentFindOneAndUpdate;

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

test("enrolled students can record lesson access and completion", async () => {
  const lessonId = "64c000000000000000000021";

  const notEnrolled = await request(`/api/enrollments/${courseAId}/progress`, {
    method: "PATCH",
    id: studentBId,
    body: { lessonId, completed: true },
  });
  assert.equal(notEnrolled.status, 403);

  const invalidLesson = await request(`/api/enrollments/${courseAId}/progress`, {
    method: "PATCH",
    id: studentAId,
    body: { lessonId: "64c000000000000000000099" },
  });
  assert.equal(invalidLesson.status, 404);

  const progressRes = await request(`/api/enrollments/${courseAId}/progress`, {
    method: "PATCH",
    id: studentAId,
    body: { lessonId, completed: true },
  });
  assert.equal(progressRes.status, 200);
  const progressBody = await progressRes.json();
  assert.equal(progressBody.progress.totalLessons, 1);
  assert.equal(progressBody.progress.completedLessons, 1);
  assert.equal(progressBody.progress.percent, 100);
  assert.equal(progressBody.enrollment.lastLessonId, lessonId);
  assert.equal(progressBody.enrollment.completedLessons.length, 1);

  const reopen = await request(`/api/enrollments/${courseAId}/progress`, {
    method: "PATCH",
    id: studentAId,
    body: { lessonId, completed: false },
  });
  assert.equal(reopen.status, 200);
  assert.equal((await reopen.json()).progress.percent, 0);
});
