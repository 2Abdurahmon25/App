import assert from "node:assert/strict";
import { test } from "node:test";

const {
  publishedLessons,
  sanitizePublicCourse,
  sanitizeStudentEnrollment,
  filterPublishedBookmarks,
} = await import("../services/courseSanitizers.js");

const course = {
  _id: "course-1",
  title: "Math 101",
  description: "Introduction to mathematics",
  teacher: { _id: "teacher-1", name: "Teacher One", email: "teacher@example.com" },
  status: "published",
  curriculum: [
    {
      _id: "module-1",
      title: "Module 1",
      description: "First module",
      lessons: [
        {
          _id: "lesson-1",
          title: "Lesson 1",
          status: "published",
          durationMinutes: 30,
          order: 1,
          isFreePreview: true,
          videoUrl: "https://youtube.com/watch?v=abc123",
          content: "Lesson content",
          learningObjectives: ["Understand basics"],
          practiceInstructions: "Practice problems",
          takeaways: ["Key takeaway"],
          resources: [
            { name: "Resource 1", url: "https://example.com/resource1", description: "A resource", type: "link" },
            { name: "Resource 2", url: "ftp://invalid.com/resource2", description: "Invalid URL" },
          ],
        },
        {
          _id: "lesson-2",
          title: "Lesson 2",
          status: "draft",
          durationMinutes: 20,
          order: 2,
        },
      ],
    },
    {
      _id: "module-2",
      title: "Module 2",
      lessons: [
        {
          _id: "lesson-3",
          title: "Lesson 3",
          status: "published",
          durationMinutes: 45,
          order: 1,
        },
      ],
    },
  ],
};

test("publishedLessons returns only published lessons across all modules", () => {
  const lessons = publishedLessons(course);
  assert.strictEqual(lessons.length, 2);
  assert.strictEqual(lessons[0].title, "Lesson 1");
  assert.strictEqual(lessons[1].title, "Lesson 3");
});

test("publishedLessons returns empty array for course without curriculum", () => {
  assert.deepEqual(publishedLessons({}), []);
  assert.deepEqual(publishedLessons(null), []);
  assert.deepEqual(publishedLessons(undefined), []);
});

test("sanitizePublicCourse returns only safe public fields", () => {
  const result = sanitizePublicCourse(course);
  assert.strictEqual(result._id, "course-1");
  assert.strictEqual(result.title, "Math 101");
  assert.strictEqual(result.description, "Introduction to mathematics");
  assert.deepEqual(result.teacher, { _id: "teacher-1", name: "Teacher One" });
  assert.strictEqual(result.teacher.email, undefined);
  assert.strictEqual(result.status, "published");
});

test("sanitizePublicCourse filters out draft lessons", () => {
  const result = sanitizePublicCourse(course);
  const allLessons = result.curriculum.flatMap((m) => m.lessons);
  assert.strictEqual(allLessons.length, 2);
  assert.ok(allLessons.every((l) => l.status === "published"));
});

test("sanitizePublicCourse includes free preview lesson details", () => {
  const result = sanitizePublicCourse(course);
  const lesson = result.curriculum[0].lessons[0];
  assert.strictEqual(lesson.isFreePreview, true);
  assert.strictEqual(lesson.videoUrl, "https://youtube.com/watch?v=abc123");
  assert.strictEqual(lesson.content, "Lesson content");
  assert.deepEqual(lesson.learningObjectives, ["Understand basics"]);
  assert.strictEqual(lesson.practiceInstructions, "Practice problems");
  assert.deepEqual(lesson.takeaways, ["Key takeaway"]);
  assert.strictEqual(lesson.resources.length, 1);
  assert.strictEqual(lesson.resources[0].name, "Resource 1");
  assert.strictEqual(lesson.resources[0].url, "https://example.com/resource1");
});

test("sanitizePublicCourse excludes non-preview lesson details", () => {
  const result = sanitizePublicCourse(course);
  // lesson-1 is a free preview; lesson-3 is published but not a preview.
  const lesson = result.curriculum[1].lessons[0];
  assert.strictEqual(lesson._id, "lesson-3");
  assert.strictEqual(lesson.videoUrl, undefined);
  assert.strictEqual(lesson.content, undefined);
  assert.strictEqual(lesson.resources, undefined);
});

test("sanitizePublicCourse filters invalid resource URLs", () => {
  const result = sanitizePublicCourse(course);
  const lesson = result.curriculum[0].lessons[0];
  assert.strictEqual(lesson.resources.length, 1);
  assert.strictEqual(lesson.resources[0].name, "Resource 1");
});

test("sanitizePublicCourse handles missing teacher gracefully", () => {
  const result = sanitizePublicCourse({ ...course, teacher: undefined });
  assert.strictEqual(result.teacher, undefined);
});

test("sanitizePublicCourse handles teacher as string", () => {
  const result = sanitizePublicCourse({ ...course, teacher: "teacher-1" });
  assert.strictEqual(result.teacher, "teacher-1");
});

test("sanitizeStudentEnrollment calculates progress based on published lessons", () => {
  const enrollment = {
    _id: "enroll-1",
    course,
    student: "student-1",
    completedLessons: ["lesson-1", "lesson-3"],
    status: "active",
    progressPercent: 0,
    activityLog: [
      { lessonId: "lesson-1", action: "completed", completedAt: new Date() },
      { lessonId: "lesson-2", action: "started", completedAt: new Date() },
    ],
  };
  const result = sanitizeStudentEnrollment(enrollment);
  assert.strictEqual(result.progressPercent, 100);
  assert.strictEqual(result.status, "completed");
  assert.deepEqual(result.completedLessons, ["lesson-1", "lesson-3"]);
  assert.strictEqual(result.activityLog.length, 1);
  assert.strictEqual(result.activityLog[0].lessonId, "lesson-1");
});

test("sanitizeStudentEnrollment returns 0 progress when no published lessons", () => {
  const enrollment = {
    _id: "enroll-1",
    course: { ...course, curriculum: [] },
    student: "student-1",
    completedLessons: [],
    status: "active",
    progressPercent: 0,
  };
  const result = sanitizeStudentEnrollment(enrollment);
  assert.strictEqual(result.progressPercent, 0);
  assert.strictEqual(result.status, "active");
});

test("sanitizeStudentEnrollment handles missing course", () => {
  const enrollment = {
    _id: "enroll-1",
    course: null,
    student: "student-1",
    completedLessons: [],
    status: "active",
    progressPercent: 0,
  };
  const result = sanitizeStudentEnrollment(enrollment);
  assert.strictEqual(result.course, null);
  assert.strictEqual(result.progressPercent, 0);
});

test("filterPublishedBookmarks returns empty array for empty input", async () => {
  const result = await filterPublishedBookmarks([]);
  assert.deepEqual(result, []);
});

test("filterPublishedBookmarks filters bookmarks by published lessons", async (t) => {
  const { default: Course } = await import("../models/Course.js");
  const originalFind = Course.find;
  t.after(() => {
    Course.find = originalFind;
  });
  Course.find = () => ({ select: async () => [course] });

  const bookmarks = [
    { _id: "bookmark-1", course: { _id: "course-1" }, lesson: "lesson-1" },
    { _id: "bookmark-2", course: { _id: "course-1" }, lesson: "lesson-2" },
    { _id: "bookmark-3", course: { _id: "course-999" }, lesson: "lesson-999" },
  ];
  const result = await filterPublishedBookmarks(bookmarks);
  assert.strictEqual(result.length, 1);
  assert.strictEqual(result[0].lessonTitle, "Lesson 1");
  assert.strictEqual(result[0]._id, "bookmark-1");
});
