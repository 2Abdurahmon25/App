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
  { default: mongoose },
  { LessonBookmark },
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("../models/Course.js"),
  import("../models/Enrollment.js"),
  import("../models/User.js"),
  import("../models/RefreshSession.js"),
  import("mongoose"),
  import("../models/Learning.js"),
  import("../config/auth.js"),
]);

RefreshSession.findOne = () => ({
  select: () => ({
    lean: async () => ({ _id: "session-1" }),
  }),
});
mongoose.startSession = async () => ({
  withTransaction: async (fn) => fn(),
  endSession: async () => {},
});
LessonBookmark.deleteMany = async () => ({ deletedCount: 0 });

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
  enrollmentFindOneAndDelete: Enrollment.findOneAndDelete,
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

async function request(path, { method = "GET", id, body } = {}) {
  const headers = {};
  if (id) headers.Authorization = bearerFor(id);
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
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
    curriculum: [{
      title: "Asoslar",
      lessons: [
        { _id: "lesson-html", title: "HTML", durationMinutes: 20, status: "published" },
        { _id: "lesson-css", title: "CSS", durationMinutes: 30, status: "published" },
        {
          _id: "lesson-draft",
          title: "Unpublished",
          content: "Private lesson content",
          videoUrl: "https://private.example/video",
          resources: [{ name: "Internal", url: "https://private.example/resource" }],
          status: "draft",
        },
      ],
    }],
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

  Enrollment.findOneAndDelete = async (filter) => {
    const index = enrollments.findIndex(
      (entry) =>
        entry.student === String(filter.student)
        && entry.course === String(filter.course),
    );
    return index < 0 ? null : enrollments.splice(index, 1)[0];
  };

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
      progressPercent: 0,
      completedAt: null,
      lastAccessedAt: new Date(),
      activityLog: [],
    };
    record.save = async function save() {
      return this;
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
  Enrollment.findOneAndDelete = originalMethods.enrollmentFindOneAndDelete;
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
  assert.ok(indexes.some(([fields]) => fields.course === 1 && Object.keys(fields).length === 1));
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

  const teacherProgressUpdate = await request(
    `/api/enrollments/${courseAId}/lessons/lesson-html`,
    { method: "PATCH", id: teacherId, body: { completed: true } },
  );
  assert.equal(teacherProgressUpdate.status, 403);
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

test("students can only unenroll from their own valid course enrollment", async () => {
  enrollments.length = 0;
  const enroll = await request(`/api/enrollments/${courseAId}`, {
    method: "POST",
    id: studentAId,
  });
  assert.equal(enroll.status, 201);

  const otherStudent = await request(`/api/enrollments/${courseAId}`, {
    method: "DELETE",
    id: studentBId,
  });
  assert.equal(otherStudent.status, 404);
  assert.equal(enrollments.length, 1);

  const teacherDelete = await request(`/api/enrollments/${courseAId}`, {
    method: "DELETE",
    id: teacherId,
  });
  assert.equal(teacherDelete.status, 403);

  const invalid = await request("/api/enrollments/not-an-object-id", {
    method: "DELETE",
    id: studentAId,
  });
  assert.equal(invalid.status, 400);

  const removed = await request(`/api/enrollments/${courseAId}`, {
    method: "DELETE",
    id: studentAId,
  });
  assert.equal(removed.status, 200);
  assert.equal(enrollments.length, 0);

  const repeated = await request(`/api/enrollments/${courseAId}`, {
    method: "DELETE",
    id: studentAId,
  });
  assert.equal(repeated.status, 404);
});

test("lesson progress is idempotent, reversible, and reflected in dashboard stats", async () => {
  enrollments.length = 0;
  const enrolled = await request(`/api/enrollments/${courseAId}`, {
    method: "POST",
    id: studentAId,
  });
  assert.equal(enrolled.status, 201);

  enrollments[0].completedLessons = ["removed-lesson-id"];
  enrollments[0].progressPercent = 50;

  const firstCompletion = await request(
    `/api/enrollments/${courseAId}/lessons/lesson-html`,
    { method: "PATCH", id: studentAId, body: { completed: true } },
  );
  assert.equal(firstCompletion.status, 200);
  const firstData = await firstCompletion.json();
  assert.equal(firstData.enrollment.progressPercent, 50);
  assert.deepEqual(firstData.enrollment.completedLessons, ["lesson-html"]);
  assert.equal(firstData.enrollment.activityLog.length, 1);
  assert.equal(firstData.enrollment.activityLog[0].action, "completed");

  const draftCompletion = await request(
    `/api/enrollments/${courseAId}/lessons/lesson-draft`,
    { method: "PATCH", id: studentAId, body: { completed: true } },
  );
  assert.equal(draftCompletion.status, 404);
  assert.deepEqual(enrollments[0].completedLessons, ["lesson-html"]);

  const repeatedCompletion = await request(
    `/api/enrollments/${courseAId}/lessons/lesson-html`,
    { method: "PATCH", id: studentAId, body: { completed: true } },
  );
  assert.equal(repeatedCompletion.status, 200);
  assert.equal((await repeatedCompletion.json()).unchanged, true);
  assert.equal(enrollments[0].activityLog.length, 1);

  const undoCompletion = await request(
    `/api/enrollments/${courseAId}/lessons/lesson-html`,
    { method: "PATCH", id: studentAId, body: { completed: false } },
  );
  assert.equal(undoCompletion.status, 200);
  const undoneData = await undoCompletion.json();
  assert.equal(undoneData.enrollment.progressPercent, 0);
  assert.equal(undoneData.enrollment.status, "active");
  assert.equal(undoneData.enrollment.activityLog[1].action, "reopened");
  assert.equal(undoneData.enrollment.activityLog.length, 2);

  const unauthorizedProgress = await request(
    `/api/enrollments/${courseAId}/lessons/lesson-html`,
    { method: "PATCH", id: studentBId, body: { completed: true } },
  );
  assert.equal(unauthorizedProgress.status, 403);

  for (const lessonId of ["lesson-html", "lesson-css"]) {
    const response = await request(
      `/api/enrollments/${courseAId}/lessons/${lessonId}`,
      { method: "PATCH", id: studentAId, body: { completed: true } },
    );
    assert.equal(response.status, 200);
  }

  const dashboard = await request("/api/enrollments/dashboard", { id: studentAId });
  assert.equal(dashboard.status, 200);
  const dashboardData = await dashboard.json();
  assert.equal(dashboardData.stats.totalEnrolled, 1);
  assert.equal(dashboardData.stats.completedCount, 1);
  assert.equal(dashboardData.stats.totalLessons, 2);
  assert.equal(dashboardData.stats.totalCompletedLessons, 2);
  assert.equal(dashboardData.stats.overallProgress, 100);
  assert.equal(dashboardData.enrollments[0].completedLessonsCount, 2);
  assert.equal(dashboardData.enrollments[0].totalLessons, 2);
  assert.deepEqual(dashboardData.enrollments[0].course.curriculum[0].lessons.map((lesson) => lesson._id), ["lesson-html", "lesson-css"]);
  assert.equal(dashboardData.enrollments[0].course.curriculum[0].lessons[0].content, undefined);
  assert.equal(dashboardData.enrollments[0].course.curriculum[0].lessons[0].videoUrl, undefined);
  assert.ok(dashboardData.recentActivity.some((activity) => activity.action === "reopened"));
  assert.equal(dashboardData.weeklyActivity.reduce((sum, day) => sum + day.lessonsCompleted, 0), 3);
});

test("lesson progress rejects invalid completion payloads and unrelated lesson IDs", async () => {
  enrollments.length = 0;
  await request(`/api/enrollments/${courseAId}`, {
    method: "POST",
    id: studentAId,
  });

  const invalidPayload = await request(
    `/api/enrollments/${courseAId}/lessons/lesson-html`,
    { method: "PATCH", id: studentAId, body: { completed: "yes" } },
  );
  assert.equal(invalidPayload.status, 400);

  const missingLesson = await request(
    `/api/enrollments/${courseAId}/lessons/not-in-course`,
    { method: "PATCH", id: studentAId, body: { completed: true } },
  );
  assert.equal(missingLesson.status, 404);
});
