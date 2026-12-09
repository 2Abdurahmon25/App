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

const teacherId = "64b000000000000000000001";
const secondTeacherId = "64b000000000000000000002";
const studentId = "64b000000000000000000003";
const familyId = "test-session-family";
const teachers = new Map();
const courses = [];
const originalMethods = {
  userFindById: User.findById,
  courseFind: Course.find,
  courseFindById: Course.findById,
  courseCreate: Course.create,
  courseFindOneAndUpdate: Course.findOneAndUpdate,
  courseFindOneAndDelete: Course.findOneAndDelete,
};
let server;
let baseUrl;

function createUser(id, role) {
  const user = {
    _id: id,
    id,
    name: role,
    email: `${role}@example.com`,
    role,
    emailVerified: true,
    refreshTokens: [{
      familyId,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    }],
  };
  teachers.set(id, user);
  return user;
}

function bearerFor(id) {
  return `Bearer ${signAccessToken(teachers.get(id), familyId)}`;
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

function makeCourse(data) {
  const now = new Date();
  return {
    _id: "64b000000000000000000010",
    ...data,
    createdAt: now,
    updatedAt: now,
  };
}

before(async () => {
  createUser(teacherId, "teacher");
  createUser(secondTeacherId, "teacher");
  createUser(studentId, "student");

  User.findById = (id) => ({
    select() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(teachers.get(String(id)) || null).then(resolve, reject);
    },
  });
  Course.find = (filter = {}) => ({
    sort() {
      const matched = filter.teacher
        ? courses.filter((course) => course.teacher === String(filter.teacher))
        : [...courses];
      return Promise.resolve(matched);
    },
  });
  Course.findById = async (id) =>
    courses.find((course) => course._id === String(id)) || null;
  Course.create = async (data) => {
    const course = makeCourse({
      ...data,
      category: data.category || "Umumiy",
      _id: `64b0000000000000000000${courses.length + 11}`,
    });
    courses.push(course);
    return course;
  };
  Course.findOneAndUpdate = async (filter, update, options) => {
    assert.equal(options.runValidators, true);
    const course = courses.find(
      (entry) =>
        entry._id === String(filter._id) &&
        entry.teacher === String(filter.teacher),
    );
    if (!course) return null;
    Object.assign(course, update.$set, { updatedAt: new Date() });
    return course;
  };
  Course.findOneAndDelete = async (filter) => {
    const index = courses.findIndex(
      (entry) =>
        entry._id === String(filter._id) &&
        entry.teacher === String(filter.teacher),
    );
    return index === -1 ? null : courses.splice(index, 1)[0];
  };

  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  User.findById = originalMethods.userFindById;
  Course.find = originalMethods.courseFind;
  Course.findById = originalMethods.courseFindById;
  Course.create = originalMethods.courseCreate;
  Course.findOneAndUpdate = originalMethods.courseFindOneAndUpdate;
  Course.findOneAndDelete = originalMethods.courseFindOneAndDelete;
});

test("course schema validates required content and teacher ownership", () => {
  const valid = new Course({
    title: "Algebra",
    description: "An introduction to algebra.",
    teacher: teacherId,
  });
  assert.equal(valid.validateSync(), undefined);
  assert.equal(valid.category, "Umumiy");

  const invalid = new Course({
    title: " ",
    description: "",
  });
  const validationError = invalid.validateSync();
  assert.ok(validationError);
  assert.ok(validationError.errors.title);
  assert.ok(validationError.errors.description);
  assert.ok(validationError.errors.teacher);
});

test("course CRUD is validated and restricted to the owning teacher", async () => {
  courses.length = 0;

  const publicList = await request("/api/courses");
  assert.equal(publicList.status, 200);
  assert.deepEqual((await publicList.json()).courses, []);

  const unauthenticatedCreate = await request("/api/courses", {
    method: "POST",
    body: { title: "Algebra", description: "An introduction." },
  });
  assert.equal(unauthenticatedCreate.status, 401);

  const studentCreate = await request("/api/courses", {
    method: "POST",
    id: studentId,
    body: { title: "Algebra", description: "An introduction." },
  });
  assert.equal(studentCreate.status, 403);

  const invalidCreate = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: { title: " ", description: "An introduction." },
  });
  assert.equal(invalidCreate.status, 400);

  const invalidCategory = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: {
      title: "Algebra",
      description: "An introduction.",
      category: " ".repeat(61),
    },
  });
  assert.equal(invalidCategory.status, 400);

  const spoofedOwner = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: {
      title: "Algebra",
      description: "An introduction.",
      teacher: secondTeacherId,
    },
  });
  assert.equal(spoofedOwner.status, 400);

  const created = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: {
      title: " Algebra ",
      description: " An introduction. ",
      category: " Technology ",
    },
  });
  assert.equal(created.status, 201);
  const createdCourse = (await created.json()).course;
  assert.equal(createdCourse.title, "Algebra");
  assert.equal(createdCourse.description, "An introduction.");
  assert.equal(createdCourse.category, "Technology");
  assert.equal(createdCourse.teacher, teacherId);

  const courseId = createdCourse._id;
  const detail = await request(`/api/courses/${courseId}`);
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).course._id, courseId);

  const invalidId = await request("/api/courses/not-an-object-id");
  assert.equal(invalidId.status, 400);
  const nonHexId = await request("/api/courses/abcdefghijkl");
  assert.equal(nonHexId.status, 400);

  const otherTeacherEdit = await request(`/api/courses/${courseId}`, {
    method: "PATCH",
    id: secondTeacherId,
    body: { title: "Not yours" },
  });
  assert.equal(otherTeacherEdit.status, 404);

  const invalidEdit = await request(`/api/courses/${courseId}`, {
    method: "PATCH",
    id: teacherId,
    body: { description: "" },
  });
  assert.equal(invalidEdit.status, 400);

  const edited = await request(`/api/courses/${courseId}`, {
    method: "PATCH",
    id: teacherId,
    body: { title: "Advanced Algebra" },
  });
  assert.equal(edited.status, 200);
  assert.equal((await edited.json()).course.title, "Advanced Algebra");

  const incompleteReplacement = await request(`/api/courses/${courseId}`, {
    method: "PUT",
    id: teacherId,
    body: { title: "Replacement" },
  });
  assert.equal(incompleteReplacement.status, 400);

  const deletedByOtherTeacher = await request(`/api/courses/${courseId}`, {
    method: "DELETE",
    id: secondTeacherId,
  });
  assert.equal(deletedByOtherTeacher.status, 404);

  const deleted = await request(`/api/courses/${courseId}`, {
    method: "DELETE",
    id: teacherId,
  });
  assert.equal(deleted.status, 200);
  const missingAfterDelete = await request(`/api/courses/${courseId}`);
  assert.equal(missingAfterDelete.status, 404);
});

test("course metadata and curriculum are validated and teacher owns a course list", async () => {
  courses.length = 0;

  const studentMine = await request("/api/courses/mine", { id: studentId });
  assert.equal(studentMine.status, 403);

  const created = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: {
      title: "Frontend asoslari",
      description: "HTML, CSS va JavaScript.",
      category: "Dasturlash",
      difficulty: "beginner",
      estimatedDuration: 320,
      learningOutcomes: ["HTML tuzilmasini yozish"],
      requirements: ["Kompyuter va internet"],
      curriculum: [
        {
          title: "Kirish",
          lessons: [
            {
              title: "Kurs bilan tanishuv",
              description: "Kurs maqsadi",
              content: "Ushbu darsda kurs tuzilmasi bilan tanishamiz.",
              duration: 12,
            },
          ],
        },
      ],
    },
  });
  assert.equal(created.status, 201);
  const createdCourse = (await created.json()).course;
  assert.equal(createdCourse.difficulty, "beginner");
  assert.equal(createdCourse.estimatedDuration, 320);
  assert.equal(createdCourse.curriculum[0].lessons[0].title, "Kurs bilan tanishuv");
  assert.equal(createdCourse.teacherName, "teacher");

  const teacherMine = await request("/api/courses/mine", { id: teacherId });
  assert.equal(teacherMine.status, 200);
  assert.equal((await teacherMine.json()).courses.length, 1);

  const invalidDifficulty = await request(`/api/courses/${createdCourse._id}`, {
    method: "PATCH",
    id: teacherId,
    body: { difficulty: "expert" },
  });
  assert.equal(invalidDifficulty.status, 400);

  const invalidCurriculum = await request(`/api/courses/${createdCourse._id}`, {
    method: "PATCH",
    id: teacherId,
    body: { curriculum: [{ title: "", lessons: [] }] },
  });
  assert.equal(invalidCurriculum.status, 400);
});
