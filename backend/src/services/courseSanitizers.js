import Course from "../models/Course.js";

function toPlainObject(value) {
  return typeof value?.toObject === "function" ? value.toObject() : { ...value };
}

function safeHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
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
    ...(module.translations ? { translations: module.translations } : {}),
    lessons: (module.lessons || [])
      .filter((lesson) => lesson.status === "published")
      .map((lesson) => {
        const preview = lesson.isFreePreview === true;
        const resources = preview
          ? (lesson.resources || []).flatMap((resource) => {
              const url = safeHttpUrl(resource.url);
              return url
                ? [{
                    name: resource.name,
                    description: resource.description || "",
                    type: resource.type || "link",
                    url,
                  }]
                : [];
            })
          : undefined;
        return {
          ...(lesson._id ? { _id: lesson._id } : {}),
          title: lesson.title,
          description: lesson.description || "",
          ...(lesson.durationMinutes ? { durationMinutes: lesson.durationMinutes } : {}),
          ...(lesson.status ? { status: lesson.status } : {}),
          ...(lesson.order !== undefined ? { order: lesson.order } : {}),
          ...(lesson.translations ? { translations: lesson.translations } : {}),
          isFreePreview: preview,
          ...(preview ? {
            videoUrl: safeHttpUrl(lesson.videoUrl),
            content: lesson.content || "",
            learningObjectives: lesson.learningObjectives || [],
            practiceInstructions: lesson.practiceInstructions || "",
            takeaways: lesson.takeaways || [],
            resources,
          } : {}),
        };
      }),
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
    new Map(publishedLessons(course).map((lesson) => [
      String(lesson._id),
      lesson.title,
    ])),
  ]));

  return bookmarks.flatMap((bookmark) => {
    const lessonTitle = lessonIdsByCourse
      .get(String(bookmark.course?._id || bookmark.course))
      ?.get(String(bookmark.lesson));
    return lessonTitle
      ? [{ ...toPlainObject(bookmark), lessonTitle }]
      : [];
  });
}
