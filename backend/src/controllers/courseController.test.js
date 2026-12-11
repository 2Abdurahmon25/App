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
  { default: mongoose },
  { default: User },
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("../models/Course.js"),
  import("../models/Enrollment.js"),
  import("mongoose"),
  import("../models/User.js"),
  import("../config/auth.js"),
]);

const teacherId = "64b000000000000000000001";
const secondTeacherId = "64b000000000000000000002";
const studentId = "64b000000000000000000003";
const adminId = "64b000000000000000000004";
const familyId = "test-session-family";
const users = new Map();
const courses = [];
const enrollments = [];
const originalMethods = {
  userFindById: User.findById,
  userFind: User.find,
  userFindOne: User.findOne,
  courseFind: Course.find,
  courseFindById: Course.findById,
  courseFindOne: Course.findOne,
  courseCreate: Course.create,
  courseFindOneAndUpdate: Course.findOneAndUpdate,
  courseFindOneAndDelete: Course.findOneAndDelete,
  enrollmentDeleteMany: Enrollment.deleteMany,
  mongooseStartSession: mongoose.startSession,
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
  users.set(id, user);
  return user;
}

function bearerFor(id) {
  return `Bearer ${signAccessToken(users.get(id), familyId)}`;
}

async function request(path, {
  method = "GET",
  id,
  body,
  file,
} = {}) {
  const headers = {};
  let requestBody;
  if (id) headers.Authorization = bearerFor(id);

  if (file) {
    const formData = new FormData();
    for (const [key, value] of Object.entries(body || {})) {
      formData.set(key, typeof value === "string" ? value : JSON.stringify(value));
    }
    formData.set(
      "coverImage",
      new Blob([file.bytes], { type: file.type }),
      file.name || "cover",
    );
    requestBody = formData;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(requestBody !== undefined ? { body: requestBody } : {}),
  });
}

function makeCourse(data) {
  const now = new Date();
  return {
    _id: "64b000000000000000000010",
    learningObjectives: [],
    curriculum: [],
    status: "published",
    ...data,
    createdAt: now,
    updatedAt: now,
  };
}

function matchesCourse(course, filter) {
  if (filter._id && course._id !== String(filter._id)) return false;
  if (filter.teacher && course.teacher !== String(filter.teacher)) return false;
  if (filter.status?.$ne && course.status === filter.status.$ne) return false;
  return true;
}

function populatedCourse(course) {
  return {
    ...course,
    teacher: users.get(String(course.teacher)) || course.teacher,
  };
}

before(async () => {
  createUser(teacherId, "teacher");
  createUser(secondTeacherId, "teacher");
  createUser(studentId, "student");
  createUser(adminId, "admin");

  User.findById = (id) => ({
    select() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(users.get(String(id)) || null).then(resolve, reject);
    },
  });
  User.find = (filter) => ({
    select() {
      return this;
    },
    sort() {
      const roles = filter.role?.$in || [];
      return Promise.resolve(
        [...users.values()]
          .filter((user) => roles.includes(user.role))
          .sort((left, right) => left.name.localeCompare(right.name)),
      );
    },
  });
  User.findOne = (filter) => ({
    select() {
      return this;
    },
    then(resolve, reject) {
      const user = users.get(String(filter._id));
      const matchesRole = !filter.role?.$in || filter.role.$in.includes(user?.role);
      return Promise.resolve(user && matchesRole ? user : null).then(resolve, reject);
    },
  });
  Course.find = (filter = {}) => ({
    populate() {
      return this;
    },
    sort() {
      return Promise.resolve(
        courses
          .filter((course) => matchesCourse(course, filter))
          .map(populatedCourse),
      );
    },
  });
  Course.findById = (id) => ({
    populate() {
      return this;
    },
    then(resolve, reject) {
      const course = courses.find((entry) => entry._id === String(id)) || null;
      return Promise.resolve(course ? populatedCourse(course) : null).then(resolve, reject);
    },
  });
  Course.findOne = async (filter) =>
    courses.find((course) => matchesCourse(course, filter)) || null;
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
    const course = courses.find((entry) => matchesCourse(entry, filter));
    if (!course) return null;
    Object.assign(course, update.$set, { updatedAt: new Date() });
    return course;
  };
  Course.findOneAndDelete = async (filter) => {
    const index = courses.findIndex((entry) => matchesCourse(entry, filter));
    return index === -1 ? null : courses.splice(index, 1)[0];
  };
  Enrollment.deleteMany = async (filter) => {
    const remaining = enrollments.filter(
      (entry) => String(entry.course) !== String(filter.course),
    );
    const deletedCount = enrollments.length - remaining.length;
    enrollments.splice(0, enrollments.length, ...remaining);
    return { deletedCount };
  };
  mongoose.startSession = async () => ({
    async withTransaction(callback) {
      const courseSnapshot = [...courses];
      const enrollmentSnapshot = [...enrollments];
      try {
        await callback();
      } catch (error) {
        courses.splice(0, courses.length, ...courseSnapshot);
        enrollments.splice(0, enrollments.length, ...enrollmentSnapshot);
        throw error;
      }
    },
    async endSession() {},
  });

  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  User.findById = originalMethods.userFindById;
  User.find = originalMethods.userFind;
  User.findOne = originalMethods.userFindOne;
  Course.find = originalMethods.courseFind;
  Course.findById = originalMethods.courseFindById;
  Course.findOne = originalMethods.courseFindOne;
  Course.create = originalMethods.courseCreate;
  Course.findOneAndUpdate = originalMethods.courseFindOneAndUpdate;
  Course.findOneAndDelete = originalMethods.courseFindOneAndDelete;
  Enrollment.deleteMany = originalMethods.enrollmentDeleteMany;
  mongoose.startSession = originalMethods.mongooseStartSession;
});

test("course schema validates content, instructor ownership, curriculum, and status", () => {
  const valid = new Course({
    title: "Algebra",
    description: "An introduction to algebra.",
    teacher: teacherId,
    difficulty: "beginner",
    learningObjectives: ["Solve linear equations"],
    curriculum: [{
      title: "Foundations",
      lessons: [{ title: "Variables", durationMinutes: 15 }],
    }],
  });
  assert.equal(valid.validateSync(), undefined);
  assert.equal(valid.category, "Umumiy");
  assert.equal(valid.status, "published");

  const invalidDifficulty = new Course({
    title: "Algebra",
    description: "An introduction.",
    teacher: teacherId,
    difficulty: "expert",
  });
  assert.ok(invalidDifficulty.validateSync().errors.difficulty);

  const invalidLesson = new Course({
    title: "Algebra",
    description: "An introduction.",
    teacher: teacherId,
    curriculum: [{ title: "Foundations", lessons: [{ title: "" }] }],
  });
  assert.ok(invalidLesson.validateSync().errors["curriculum.0.lessons.0.title"]);
});

test("course CRUD validates input and protects teacher ownership", async () => {
  courses.length = 0;
  enrollments.length = 0;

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

  const invalidCurriculum = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: {
      title: "Algebra",
      description: "An introduction.",
      curriculum: [{ title: "Foundations", lessons: [{ title: "" }] }],
    },
  });
  assert.equal(invalidCurriculum.status, 400);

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
      difficulty: "beginner",
      learningObjectives: ["Solve equations"],
      curriculum: [{
        title: "Foundations",
        lessons: [{ title: "Variables", durationMinutes: 15 }],
      }],
    },
  });
  assert.equal(created.status, 201);
  const createdCourse = (await created.json()).course;
  assert.equal(createdCourse.title, "Algebra");
  assert.equal(createdCourse.description, "An introduction.");
  assert.equal(createdCourse.category, "Technology");
  assert.equal(createdCourse.teacher, teacherId);
  assert.equal(createdCourse.difficulty, "beginner");
  assert.equal(createdCourse.curriculum[0].lessons[0].durationMinutes, 15);

  const courseId = createdCourse._id;
  const updatedList = await request("/api/courses");
  assert.equal((await updatedList.json()).courses[0].teacher.name, "teacher");

  const detail = await request(`/api/courses/${courseId}`);
  assert.equal(detail.status, 200);
  const detailBody = await detail.json();
  assert.equal(detailBody.course._id, courseId);
  assert.equal(detailBody.course.teacher.name, "teacher");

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
  const studentEdit = await request(`/api/courses/${courseId}`, {
    method: "PATCH",
    id: studentId,
    body: { title: "Student edit" },
  });
  assert.equal(studentEdit.status, 403);

  const invalidEdit = await request(`/api/courses/${courseId}`, {
    method: "PATCH",
    id: teacherId,
    body: { description: "" },
  });
  assert.equal(invalidEdit.status, 400);

  const edited = await request(`/api/courses/${courseId}`, {
    method: "PATCH",
    id: teacherId,
    body: { title: "Advanced Algebra", status: "draft" },
  });
  assert.equal(edited.status, 200);
  assert.equal((await edited.json()).course.title, "Advanced Algebra");

  const hiddenFromCatalog = await request("/api/courses");
  assert.deepEqual((await hiddenFromCatalog.json()).courses, []);
  const hiddenDetail = await request(`/api/courses/${courseId}`);
  assert.equal(hiddenDetail.status, 404);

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
  const studentDelete = await request(`/api/courses/${courseId}`, {
    method: "DELETE",
    id: studentId,
  });
  assert.equal(studentDelete.status, 403);

  enrollments.push({ course: courseId, student: studentId });
  const deleteMany = Enrollment.deleteMany;
  Enrollment.deleteMany = async () => {
    throw new Error("Enrollment cleanup failed");
  };
  const failedDelete = await request(`/api/courses/${courseId}`, {
    method: "DELETE",
    id: teacherId,
  });
  Enrollment.deleteMany = deleteMany;
  assert.equal(failedDelete.status, 500);
  assert.equal(courses.some((course) => course._id === courseId), true);
  assert.equal(enrollments.length, 1);

  const deleted = await request(`/api/courses/${courseId}`, {
    method: "DELETE",
    id: teacherId,
  });
  assert.equal(deleted.status, 200);
  assert.equal(enrollments.length, 0);
});

test("administrators can assign instructors while teachers manage only their courses", async () => {
  courses.length = 0;
  enrollments.length = 0;

  const createdByTeacher = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: { title: "Teacher course", description: "Teacher-owned course." },
  });
  assert.equal(createdByTeacher.status, 201);

  const teacherManaged = await request("/api/courses/manage", { id: teacherId });
  assert.equal((await teacherManaged.json()).courses.length, 1);
  const secondTeacherManaged = await request("/api/courses/manage", {
    id: secondTeacherId,
  });
  assert.deepEqual((await secondTeacherManaged.json()).courses, []);

  const instructors = await request("/api/courses/manage/instructors", {
    id: adminId,
  });
  assert.equal(instructors.status, 200);
  assert.equal((await instructors.json()).instructors.length, 2);

  const teacherCannotListInstructors = await request(
    "/api/courses/manage/instructors",
    { id: teacherId },
  );
  assert.equal(teacherCannotListInstructors.status, 403);

  const createdByAdmin = await request("/api/courses", {
    method: "POST",
    id: adminId,
    body: {
      title: "Draft course",
      description: "Course created by an administrator.",
      instructorId: secondTeacherId,
      status: "draft",
    },
  });
  assert.equal(createdByAdmin.status, 201);
  const adminCourse = (await createdByAdmin.json()).course;
  assert.equal(adminCourse.teacher, secondTeacherId);
  assert.equal(adminCourse.status, "draft");

  const allManaged = await request("/api/courses/manage", { id: adminId });
  assert.equal((await allManaged.json()).courses.length, 2);

  const publishedCatalog = await request("/api/courses");
  const catalogCourses = (await publishedCatalog.json()).courses;
  assert.equal(catalogCourses.length, 1);
  assert.equal(catalogCourses[0].title, "Teacher course");

  const published = await request(`/api/courses/${adminCourse._id}`, {
    method: "PATCH",
    id: adminId,
    body: { status: "published", difficulty: "advanced" },
  });
  assert.equal(published.status, 200);
  assert.equal((await published.json()).course.status, "published");

  const nowPublic = await request("/api/courses");
  assert.equal((await nowPublic.json()).courses.length, 2);

  enrollments.push({ course: adminCourse._id, student: studentId });
  const adminDelete = await request(`/api/courses/${adminCourse._id}`, {
    method: "DELETE",
    id: adminId,
  });
  assert.equal(adminDelete.status, 200);
  assert.equal(enrollments.some((entry) => entry.course === adminCourse._id), false);
});

test("cover uploads validate type and size, store generated filenames, and clean up", async () => {
  courses.length = 0;
  const invalidSignature = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: {
      title: "Image test",
      description: "Reject content that is not actually a supported image.",
    },
    file: {
      name: "fake.png",
      type: "image/png",
      bytes: Buffer.from("not an image"),
    },
  });
  assert.equal(invalidSignature.status, 400);

  const spoofedCoverPath = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: {
      title: "Image test",
      description: "Cover paths are controlled by the upload service.",
      coverImage: "../../private.png",
    },
  });
  assert.equal(spoofedCoverPath.status, 400);

  const tooLarge = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: { title: "Large image", description: "Reject oversized files." },
    file: {
      name: "large.png",
      type: "image/png",
      bytes: Buffer.alloc(5 * 1024 * 1024 + 1),
    },
  });
  assert.equal(tooLarge.status, 413);

  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x00,
  ]);
  const uploaded = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: { title: "Image course", description: "Course with a stored cover." },
    file: { name: "../unsafe.png", type: "image/png", bytes: pngHeader },
  });
  assert.equal(uploaded.status, 201);
  const course = (await uploaded.json()).course;
  assert.match(course.coverImage, /^[\da-f-]{36}\.png$/i);

  const coverResponse = await fetch(`${baseUrl}/course-covers/${course.coverImage}`);
  assert.equal(coverResponse.status, 200);
  assert.equal(coverResponse.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await coverResponse.arrayBuffer()), pngHeader);

  const webpHeader = Buffer.from("RIFF0000WEBP", "ascii");
  const replacement = await request(`/api/courses/${course._id}`, {
    method: "PATCH",
    id: teacherId,
    body: { title: "Updated image course" },
    file: { name: "replacement.webp", type: "image/webp", bytes: webpHeader },
  });
  assert.equal(replacement.status, 200);
  const replacedCourse = (await replacement.json()).course;
  assert.notEqual(replacedCourse.coverImage, course.coverImage);
  assert.match(replacedCourse.coverImage, /^[\da-f-]{36}\.webp$/i);
  const oldCover = await fetch(`${baseUrl}/course-covers/${course.coverImage}`);
  assert.equal(oldCover.status, 404);

  const deleted = await request(`/api/courses/${course._id}`, {
    method: "DELETE",
    id: teacherId,
  });
  assert.equal(deleted.status, 200);
  const removedCover = await fetch(
    `${baseUrl}/course-covers/${replacedCourse.coverImage}`,
  );
  assert.equal(removedCover.status, 404);
});
