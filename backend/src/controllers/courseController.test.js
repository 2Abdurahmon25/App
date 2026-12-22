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
  { default: RefreshSession },
  { Announcement, CourseReview, Discussion, LessonBookmark, LessonNote, Quiz, QuizAttempt },
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("../models/Course.js"),
  import("../models/Enrollment.js"),
  import("mongoose"),
  import("../models/User.js"),
  import("../models/RefreshSession.js"),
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

const teacherId = "64b000000000000000000001";
const secondTeacherId = "64b000000000000000000002";
const studentId = "64b000000000000000000003";
const adminId = "64b000000000000000000004";
const familyId = "test-session-family";
const users = new Map();
const courses = [];
const enrollments = [];
const quizzes = [];
const quizAttempts = [];
const announcements = [];
const discussions = [];
const lessonNotes = [];
const lessonBookmarks = [];
const courseReviews = [];
const originalMethods = {
  userFindById: User.findById,
  userFind: User.find,
  userFindOne: User.findOne,
  userCountDocuments: User.countDocuments,
  userDistinct: User.distinct,
  courseFind: Course.find,
  courseCountDocuments: Course.countDocuments,
  courseDistinct: Course.distinct,
  courseAggregate: Course.aggregate,
  coursePopulate: Course.populate,
  courseFindById: Course.findById,
  courseFindOne: Course.findOne,
  courseCreate: Course.create,
  courseFindOneAndUpdate: Course.findOneAndUpdate,
  courseFindOneAndDelete: Course.findOneAndDelete,
  enrollmentDeleteMany: Enrollment.deleteMany,
  courseReviewDeleteMany: CourseReview.deleteMany,
  quizUpdateMany: Quiz.updateMany,
  quizDeleteMany: Quiz.deleteMany,
  quizAttemptDeleteMany: QuizAttempt.deleteMany,
  announcementUpdateMany: Announcement.updateMany,
  announcementDeleteMany: Announcement.deleteMany,
  discussionDeleteMany: Discussion.deleteMany,
  lessonNoteDeleteMany: LessonNote.deleteMany,
  lessonBookmarkDeleteMany: LessonBookmark.deleteMany,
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
  if (filter.category && course.category !== filter.category) return false;
  if (filter.difficulty && course.difficulty !== filter.difficulty) return false;
  if (filter.$or && !filter.$or.some((condition) => {
    const [field, matcher] = Object.entries(condition)[0] || [];
    if (!field || !matcher) return false;
    if (field === "teacher") {
      return matcher.$in?.includes(course.teacher);
    }
    return matcher.test(String(course[field] || ""));
  })) return false;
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
  User.find = (filter) => {
    const roles = filter.role?.$in || [];
    const matched = [...users.values()]
      .filter((user) => roles.includes(user.role))
      .sort((left, right) => left.name.localeCompare(right.name));
    let skip = 0;
    let limit = matched.length;
    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      skip(count) {
        skip = count;
        return this;
      },
      limit(count) {
        limit = count;
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve(matched.slice(skip, skip + limit)).then(resolve, reject);
      },
    };
  };
  User.countDocuments = async (filter = {}) => {
    const roles = filter.role?.$in;
    return roles
      ? [...users.values()].filter((user) => roles.includes(user.role)).length
      : users.size;
  };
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
  User.distinct = async (field, filter) => {
    if (field !== "_id") return [];
    return [...users.values()]
      .filter((user) => filter.role?.$in?.includes(user.role))
      .filter((user) => filter.name.test(user.name))
      .map((user) => user._id);
  };
  const matchingCourses = (filter = {}) => courses.filter(
    (course) => matchesCourse(course, filter),
  );
  Course.countDocuments = async (filter = {}) => matchingCourses(filter).length;
  Course.distinct = async (field, filter = {}) => [...new Set(
    courses
      .filter((course) => matchesCourse(course, filter))
      .map((course) => course[field])
      .filter((value) => value !== undefined),
  )];
  Course.aggregate = async (pipeline) => {
    const filter = pipeline.find((stage) => stage.$match)?.$match || {};
    const sort = pipeline.find((stage) => stage.$sort)?.$sort || {};
    const skip = pipeline.find((stage) => Object.hasOwn(stage, "$skip"))?.$skip || 0;
    const limit = pipeline.find((stage) => Object.hasOwn(stage, "$limit"))?.$limit;
    let results = matchingCourses(filter).map((course) => ({
      ...course,
      enrollmentCount: enrollments.filter(
        (entry) => String(entry.course) === String(course._id),
      ).length,
    }));
    results.sort((left, right) => {
      for (const [field, direction] of Object.entries(sort)) {
        const comparison = left[field] < right[field] ? -1 : left[field] > right[field] ? 1 : 0;
        if (comparison) return comparison * direction;
      }
      return 0;
    });
    results = results.slice(skip, limit === undefined ? undefined : skip + limit);
    return results;
  };
  Course.populate = async (documents) => documents.map(populatedCourse);
  Course.find = (filter = {}) => {
    let results = matchingCourses(filter).map(populatedCourse);
    const query = {
    populate() {
      return this;
    },
    sort(sortSpec) {
      const [[field, direction]] = Object.entries(sortSpec || {});
      if (field) {
        results = [...results].sort((left, right) => {
          const comparison = String(left[field] || "").localeCompare(String(right[field] || ""));
          return comparison * direction;
        });
      }
      return this;
    },
    skip(count) {
      this.skipCount = count;
      return this;
    },
    limit(count) {
      results = results.slice(this.skipCount || 0, (this.skipCount || 0) + count);
      return Promise.resolve(results);
    },
    then(resolve, reject) {
      return Promise.resolve(results).then(resolve, reject);
    },
    };
    return query;
  };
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
  const deleteByCourse = async (records, filter) => {
    const remaining = records.filter((entry) => String(entry.course) !== String(filter.course));
    const deletedCount = records.length - remaining.length;
    records.splice(0, records.length, ...remaining);
    return { deletedCount };
  };
  Quiz.updateMany = async (filter, update) => {
    for (const quiz of quizzes.filter((entry) => String(entry.course) === String(filter.course))) {
      Object.assign(quiz, update.$set);
    }
    return { modifiedCount: quizzes.length };
  };
  Announcement.updateMany = async (filter, update) => {
    for (const announcement of announcements.filter((entry) => String(entry.course) === String(filter.course))) {
      Object.assign(announcement, update.$set);
    }
    return { modifiedCount: announcements.length };
  };
  Quiz.deleteMany = (filter) => deleteByCourse(quizzes, filter);
  QuizAttempt.deleteMany = (filter) => deleteByCourse(quizAttempts, filter);
  Announcement.deleteMany = (filter) => deleteByCourse(announcements, filter);
  Discussion.deleteMany = (filter) => deleteByCourse(discussions, filter);
  LessonNote.deleteMany = (filter) => deleteByCourse(lessonNotes, filter);
  LessonBookmark.deleteMany = (filter) => deleteByCourse(lessonBookmarks, filter);
  CourseReview.deleteMany = (filter) => deleteByCourse(courseReviews, filter);
  mongoose.startSession = async () => ({
    async withTransaction(callback) {
      const courseSnapshot = courses.map((entry) => ({ ...entry }));
      const enrollmentSnapshot = enrollments.map((entry) => ({ ...entry }));
      const relatedSnapshots = [
        [quizzes, quizzes.map((entry) => ({ ...entry }))],
        [quizAttempts, quizAttempts.map((entry) => ({ ...entry }))],
        [announcements, announcements.map((entry) => ({ ...entry }))],
        [discussions, discussions.map((entry) => ({ ...entry }))],
        [lessonNotes, lessonNotes.map((entry) => ({ ...entry }))],
        [lessonBookmarks, lessonBookmarks.map((entry) => ({ ...entry }))],
      ];
      try {
        await callback();
      } catch (error) {
        courses.splice(0, courses.length, ...courseSnapshot);
        enrollments.splice(0, enrollments.length, ...enrollmentSnapshot);
        for (const [collection, snapshot] of relatedSnapshots) {
          collection.splice(0, collection.length, ...snapshot);
        }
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
  User.countDocuments = originalMethods.userCountDocuments;
  User.distinct = originalMethods.userDistinct;
  Course.find = originalMethods.courseFind;
  Course.countDocuments = originalMethods.courseCountDocuments;
  Course.distinct = originalMethods.courseDistinct;
  Course.aggregate = originalMethods.courseAggregate;
  Course.populate = originalMethods.coursePopulate;
  Course.findById = originalMethods.courseFindById;
  Course.findOne = originalMethods.courseFindOne;
  Course.create = originalMethods.courseCreate;
  Course.findOneAndUpdate = originalMethods.courseFindOneAndUpdate;
  Course.findOneAndDelete = originalMethods.courseFindOneAndDelete;
  Enrollment.deleteMany = originalMethods.enrollmentDeleteMany;
  CourseReview.deleteMany = originalMethods.courseReviewDeleteMany;
  Quiz.updateMany = originalMethods.quizUpdateMany;
  Quiz.deleteMany = originalMethods.quizDeleteMany;
  QuizAttempt.deleteMany = originalMethods.quizAttemptDeleteMany;
  Announcement.updateMany = originalMethods.announcementUpdateMany;
  Announcement.deleteMany = originalMethods.announcementDeleteMany;
  Discussion.deleteMany = originalMethods.discussionDeleteMany;
  LessonNote.deleteMany = originalMethods.lessonNoteDeleteMany;
  LessonBookmark.deleteMany = originalMethods.lessonBookmarkDeleteMany;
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

  const storedCourse = courses.find((course) => course._id === courseId);
  storedCourse.curriculum = [
    {
      _id: "64b000000000000000000031",
      title: "Module One",
      description: "First module",
      lessons: [
        {
          _id: "64b000000000000000000041",
          title: "Lesson One",
          description: "First lesson",
          content: "Keep this rich lesson content.",
          videoUrl: "https://example.com/lesson-one.mp4",
          practiceInstructions: "Complete the first exercise.",
          resources: [{ name: "Guide", description: "", type: "link", url: "https://example.com/guide" }],
          status: "published",
          order: 0,
        },
        {
          _id: "64b000000000000000000042",
          title: "Lesson Two",
          description: "Second lesson",
          content: "Keep this second lesson content.",
          status: "draft",
          order: 1,
        },
      ],
    },
    {
      _id: "64b000000000000000000032",
      title: "Module Two",
      description: "Second module",
      lessons: [{ _id: "64b000000000000000000043", title: "Lesson Three", description: "Third lesson" }],
    },
  ];
  const reordered = await request(`/api/courses/${courseId}`, {
    method: "PATCH",
    id: teacherId,
    body: {
      curriculum: [
        {
          _id: "64b000000000000000000032",
          title: "Module Two",
          description: "Second module",
          lessons: [{ _id: "64b000000000000000000043", title: "Lesson Three", description: "Third lesson" }],
        },
        {
          _id: "64b000000000000000000031",
          title: "Module One",
          description: "First module",
          lessons: [
            {
              _id: "64b000000000000000000042",
              title: "Lesson Two",
              description: "Second lesson",
              content: "Keep this second lesson content.",
              status: "draft",
              order: 0,
            },
            {
              _id: "64b000000000000000000041",
              title: "Lesson One",
              description: "First lesson",
              content: "Keep this rich lesson content.",
              videoUrl: "https://example.com/lesson-one.mp4",
              practiceInstructions: "Complete the first exercise.",
              resources: [{ name: "Guide", description: "", type: "link", url: "https://example.com/guide" }],
              status: "published",
              order: 1,
            },
          ],
        },
      ],
    },
  });
  assert.equal(reordered.status, 200);
  const reorderedCurriculum = (await reordered.json()).course.curriculum;
  assert.deepEqual(reorderedCurriculum.map((module) => module._id), [
    "64b000000000000000000032",
    "64b000000000000000000031",
  ]);
  assert.deepEqual(reorderedCurriculum[1].lessons.map((lesson) => lesson._id), [
    "64b000000000000000000042",
    "64b000000000000000000041",
  ]);
  assert.equal(reorderedCurriculum[1].lessons[1].status, "published");
  assert.equal(reorderedCurriculum[1].lessons[1].content, "Keep this rich lesson content.");
  assert.equal(reorderedCurriculum[1].lessons[1].practiceInstructions, "Complete the first exercise.");
  assert.equal(reorderedCurriculum[1].lessons[1].resources[0].name, "Guide");
  assert.equal(reorderedCurriculum[1].lessons[0].status, "draft");

  const invalidNestedId = await request(`/api/courses/${courseId}`, {
    method: "PATCH",
    id: teacherId,
    body: {
      curriculum: [{ _id: "not-an-id", title: "Invalid", lessons: [] }],
    },
  });
  assert.equal(invalidNestedId.status, 400);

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
  quizzes.push({ course: courseId, teacher: teacherId });
  quizAttempts.push({ course: courseId, quiz: "quiz-for-course" });
  announcements.push({ course: courseId, teacher: teacherId });
  discussions.push({ course: courseId });
  lessonNotes.push({ course: courseId });
  lessonBookmarks.push({ course: courseId });
  courseReviews.push({ course: courseId, student: studentId, rating: 5 });
  let courseReviewCleanupCount = 0;
  CourseReview.deleteMany = async (filter) => {
    courseReviewCleanupCount += 1;
    const remaining = courseReviews.filter(
      (entry) => String(entry.course) !== String(filter.course),
    );
    const deletedCount = courseReviews.length - remaining.length;
    courseReviews.splice(0, courseReviews.length, ...remaining);
    return { deletedCount };
  };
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
  assert.equal(quizzes.length, 1);
  assert.equal(quizAttempts.length, 1);
  assert.equal(announcements.length, 1);
  assert.equal(discussions.length, 1);
  assert.equal(lessonNotes.length, 1);
  assert.equal(lessonBookmarks.length, 1);
  assert.equal(courseReviews.length, 1);

  const deleted = await request(`/api/courses/${courseId}`, {
    method: "DELETE",
    id: teacherId,
  });
  assert.equal(deleted.status, 200);
  assert.equal(enrollments.length, 0);
  assert.equal(quizzes.length, 0);
  assert.equal(quizAttempts.length, 0);
  assert.equal(announcements.length, 0);
  assert.equal(discussions.length, 0);
  assert.equal(lessonNotes.length, 0);
  assert.equal(lessonBookmarks.length, 0);
  assert.equal(courseReviews.length, 0);
  assert.equal(courseReviewCleanupCount, 1);
});

test("public course responses expose only safe content from published free-preview lessons", async () => {
  courses.length = 0;
  const created = await request("/api/courses", {
    method: "POST",
    id: teacherId,
    body: {
      title: "Public course",
      description: "Public outline only.",
      curriculum: [{
        title: "Module",
        lessons: [
          {
            title: "Published lesson",
            description: "Public summary",
            status: "published",
            isFreePreview: true,
            content: "Private lesson body",
            videoUrl: "https://private.example/video",
            practiceInstructions: "Internal practice",
            resources: [
              { name: "Preview resource", url: "https://private.example/resource" },
              { name: "Unsafe resource", url: "https://user:pass@private.example/unsafe-resource" },
            ],
          },
          {
            title: "Published locked lesson",
            status: "published",
            content: "Private lesson body",
            videoUrl: "https://private.example/locked-video",
            resources: [{ name: "Private resource", url: "https://private.example/locked-resource" }],
          },
          {
            title: "Draft lesson",
            status: "draft",
            content: "Unpublished content",
          },
        ],
      }],
    },
  });
  assert.equal(created.status, 201);
  const courseId = (await created.json()).course._id;

  const catalog = await request("/api/courses");
  const catalogCourse = (await catalog.json()).courses[0];
  assert.equal(catalogCourse.teacher.email, undefined);
  assert.equal(catalogCourse.curriculum[0].lessons.length, 2);
  assert.equal(catalogCourse.curriculum[0].lessons[0].content, "Private lesson body");
  assert.equal(catalogCourse.curriculum[0].lessons[0].videoUrl, "https://private.example/video");
  assert.equal(catalogCourse.curriculum[0].lessons[0].resources.length, 1);
  assert.equal(catalogCourse.curriculum[0].lessons[0].resources[0].name, "Preview resource");
  assert.equal(catalogCourse.curriculum[0].lessons[1].content, undefined);
  assert.equal(catalogCourse.curriculum[0].lessons[1].videoUrl, undefined);
  assert.equal(catalogCourse.curriculum[0].lessons[1].resources, undefined);

  const detail = await request(`/api/courses/${courseId}`);
  const detailCourse = (await detail.json()).course;
  assert.equal(detailCourse.teacher.email, undefined);
  assert.equal(detailCourse.curriculum[0].lessons.length, 2);
  assert.equal(detailCourse.curriculum[0].lessons[0].content, "Private lesson body");
});

test("public catalog filtering and pagination are applied before returning courses", async () => {
  courses.length = 0;
  for (let index = 1; index <= 12; index += 1) {
    courses.push(makeCourse({
      _id: `64b0000000000000000001${String(index).padStart(2, "0")}`,
      title: `Technology Course ${String(index).padStart(2, "0")}`,
      description: "Public catalog fixture",
      category: "Technology",
      difficulty: "beginner",
      teacher: teacherId,
    }));
  }
  courses.push(makeCourse({
    _id: "64b000000000000000000199",
    title: "Other Category Course",
    category: "Business",
    teacher: teacherId,
  }));

  const response = await request(
    "/api/courses?category=Technology&difficulty=beginner&sort=title&page=2&limit=5",
  );
  assert.equal(response.status, 200);
  const catalog = await response.json();
  assert.equal(catalog.pagination.total, 12);
  assert.equal(catalog.pagination.page, 2);
  assert.equal(catalog.pagination.totalPages, 3);
  assert.equal(catalog.courses.length, 5);
  assert.deepEqual(
    catalog.courses.map((course) => course.title),
    [
      "Technology Course 06",
      "Technology Course 07",
      "Technology Course 08",
      "Technology Course 09",
      "Technology Course 10",
    ],
  );

  enrollments.length = 0;
  enrollments.push(
    { course: courses[0]._id },
    { course: courses[0]._id },
    { course: courses[1]._id },
  );
  const popular = await request("/api/courses?sort=popular&limit=2");
  const popularCourses = (await popular.json()).courses;
  assert.deepEqual(
    popularCourses.map((course) => course._id),
    [courses[0]._id, courses[1]._id],
  );
  assert.deepEqual(
    popularCourses.map((course) => course.enrollmentCount),
    [2, 1],
  );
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

  const reassignableCourseId=(await createdByTeacher.json()).course._id;
  quizzes.push({ course:reassignableCourseId, teacher:teacherId });
  announcements.push({ course:reassignableCourseId, teacher:teacherId });
  const reassigned=await request(`/api/courses/${reassignableCourseId}`,{
    method:"PATCH",
    id:adminId,
    body:{instructorId:secondTeacherId},
  });
  assert.equal(reassigned.status,200);
  assert.equal((await reassigned.json()).course.teacher,secondTeacherId);
  assert.equal(quizzes[0].teacher,secondTeacherId);
  assert.equal(announcements[0].teacher,secondTeacherId);

  const updateAnnouncements=Announcement.updateMany;
  Announcement.updateMany=async()=>{throw new Error("Announcement reassignment failed");};
  const failedReassignment=await request(`/api/courses/${reassignableCourseId}`,{
    method:"PATCH",
    id:adminId,
    body:{instructorId:teacherId},
  });
  Announcement.updateMany=updateAnnouncements;
  assert.equal(failedReassignment.status,500);
  assert.equal(courses.find((course)=>course._id===reassignableCourseId).teacher,secondTeacherId);
  assert.equal(quizzes[0].teacher,secondTeacherId);
  assert.equal(announcements[0].teacher,secondTeacherId);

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
