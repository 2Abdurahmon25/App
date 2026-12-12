import Course from "../models/Course.js";

function toPlainObject(value) {
  return typeof value?.toObject === "function" ? value.toObject() : { ...value };
}

export function publishedLessons(course) {
  return (course?.curriculum || []).flatMap((module) =>
    (module.lessons || []).filter((lesson) => lesson.status === "published"),
  );
}

export function sanitizePublicCourse(course) {
  const value = toPlainObject(course);

  if (value.teacher && typeof value.teacher === "object") {
    value.teacher = {
      ...(value.teacher._id ? { _id: value.teacher._id } : {}),
      ...(value.teacher.name ? { name: value.teacher.name } : {}),
    };
  }

  value.curriculum = (value.curriculum || []).map((module) => ({
    ...(module._id ? { _id: module._id } : {}),
    title: module.title,
    description: module.description || "",
    lessons: (module.lessons || [])
      .filter((lesson) => lesson.status === "published")
      .map((lesson) => ({
        ...(lesson._id ? { _id: lesson._id } : {}),
        title: lesson.title,
        description: lesson.description || "",
        ...(lesson.durationMinutes ? { durationMinutes: lesson.durationMinutes } : {}),
        ...(lesson.status ? { status: lesson.status } : {}),
        ...(lesson.order !== undefined ? { order: lesson.order } : {}),
      })),
  }));

  return value;
}

export function sanitizeStudentEnrollment(enrollment) {
  const value = toPlainObject(enrollment);
  const course = value.course && typeof value.course === "object"
    ? sanitizePublicCourse(value.course)
    : value.course;
  const publishedIds = new Set(
    publishedLessons(course).map((lesson) => String(lesson._id)),
  );
  const completedLessons = (value.completedLessons || [])
    .map(String)
    .filter((lessonId) => publishedIds.has(lessonId));
  const totalLessons = publishedIds.size;
  const progressPercent = totalLessons
    ? Math.round((completedLessons.length / totalLessons) * 100)
    : 0;
  const isCompleted = totalLessons > 0 && completedLessons.length === totalLessons;

  return {
    ...value,
    course,
    completedLessons,
    progressPercent,
    status: isCompleted ? "completed" : "active",
    completedAt: isCompleted ? value.completedAt : null,
    activityLog: (value.activityLog || []).filter((entry) =>
      publishedIds.has(String(entry.lessonId)),
    ),
  };
}

export async function filterPublishedBookmarks(bookmarks) {
  if (!bookmarks.length) return [];

  const courseIds = [...new Set(bookmarks.map((bookmark) =>
    String(bookmark.course?._id || bookmark.course),
  ))];
  const courses = await Course.find({ _id: { $in: courseIds } })
    .select("_id curriculum");
  const lessonIdsByCourse = new Map(courses.map((course) => [
    String(course._id),
    new Set(publishedLessons(course).map((lesson) => String(lesson._id))),
  ]));

  return bookmarks.filter((bookmark) =>
    lessonIdsByCourse.get(String(bookmark.course?._id || bookmark.course))
      ?.has(String(bookmark.lesson)),
  );
}
