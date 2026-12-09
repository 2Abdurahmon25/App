const categoryTranslations = new Map([
  ["general", "Umumiy"],
  ["technology", "Texnologiya"],
  ["design", "Dizayn"],
  ["mathematics", "Matematika"],
  ["math", "Matematika"],
  ["science", "Tabiiy fanlar"],
  ["business", "Biznes"],
  ["programming", "Dasturlash"],
  ["web development", "Veb dasturlash"],
  ["data & digital skills", "Ma’lumotlar va raqamli ko‘nikmalar"],
  ["learning & productivity", "Ta’lim va samaradorlik"],
]);

const difficultyTranslations = {
  beginner: "Boshlang‘ich",
  intermediate: "O‘rta",
  advanced: "Ilg‘or",
};

export function getLocalizedCourseCategory(course) {
  const category =
    typeof course?.category === "string" ? course.category.trim() : "";
  if (!category) {
    return "Umumiy";
  }

  return categoryTranslations.get(category.toLocaleLowerCase()) || category;
}

export function getCourseDifficulty(course) {
  return difficultyTranslations[course?.difficulty] || difficultyTranslations.beginner;
}

export function getCourseLessons(course) {
  if (!Array.isArray(course?.curriculum)) {
    return [];
  }

  return course.curriculum.flatMap((section) =>
    Array.isArray(section.lessons) ? section.lessons : [],
  );
}

export function getCourseLessonCount(course) {
  return getCourseLessons(course).length;
}

export function getCourseDuration(course) {
  if (Number.isFinite(course?.estimatedDuration) && course.estimatedDuration > 0) {
    return course.estimatedDuration;
  }

  return getCourseLessons(course).reduce(
    (total, lesson) => total + (Number(lesson.duration) || 0),
    0,
  );
}

export function formatCourseDuration(minutes) {
  if (!minutes || minutes <= 0) {
    return "Davomiyligi belgilanmagan";
  }

  if (minutes < 60) {
    return `${minutes} daqiqa`;
  }

  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder === 0 ? `${hours} soat` : `${hours} soat ${remainder} daqiqa`;
}

export function getCourseInitials(course) {
  const words = String(course?.title || "Kurs")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  return words.map((word) => word.charAt(0).toUpperCase()).join("") || "E";
}

export function getEnrollmentProgress(enrollment, course) {
  const courseData = course || enrollment?.course;
  const lessons = getCourseLessons(courseData);
  const completed = Array.isArray(enrollment?.completedLessons)
    ? enrollment.completedLessons
    : [];
  const completedCount = lessons.filter((lesson) =>
    completed.some((id) => String(id) === String(lesson._id)),
  ).length;

  return {
    totalLessons: lessons.length,
    completedLessons: completedCount,
    percent: lessons.length === 0
      ? 0
      : Math.round((completedCount / lessons.length) * 100),
  };
}

export function flattenCourseLessons(course) {
  return (course?.curriculum || []).flatMap((section) =>
    (section.lessons || []).map((lesson) => ({
      ...lesson,
      sectionId: section._id,
      sectionTitle: section.title,
    })),
  );
}
