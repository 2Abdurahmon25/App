const categoryTranslationKeys = new Map([
  ["general", "course.category.general"],
  ["technology", "course.category.technology"],
  ["design", "course.category.design"],
  ["mathematics", "course.category.mathematics"],
  ["math", "course.category.mathematics"],
  ["science", "course.category.science"],
  ["business", "course.category.business"],
  ["programming", "course.category.programming"],
  ["web development", "course.category.webDevelopment"],
  ["data & digital skills", "course.category.dataSkills"],
  ["learning & productivity", "course.category.learningProductivity"],
  ["languages", "course.category.languages"],
  ["software & it", "course.category.softwareIt"],
  ["chess & strategy", "course.category.chessStrategy"],
  ["sciences & exam prep", "course.category.sciencesExamPrep"],
  ["business & finance", "course.category.businessFinance"],
  ["design & creativity", "course.category.designCreativity"],
  ["world knowledge & humanities", "course.category.worldHumanities"],
  ["thinking & study skills", "course.category.thinkingStudy"],
  ["career & everyday skills", "course.category.careerEveryday"],
]);
const difficultyTranslationKeys = new Map([
  ["beginner", "course.difficulty.beginner"],
  ["intermediate", "course.difficulty.intermediate"],
  ["advanced", "course.difficulty.advanced"],
]);
const categoryUzbekLabels = new Map([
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
  ["languages", "Tillar"],
  ["software & it", "Dasturlash va IT"],
  ["chess & strategy", "Shaxmat va strategiya"],
  ["sciences & exam prep", "Fanlar va imtihonga tayyorgarlik"],
  ["business & finance", "Biznes va moliya"],
  ["design & creativity", "Dizayn va ijodkorlik"],
  ["world knowledge & humanities", "Dunyo bilimlari va gumanitar fanlar"],
  ["thinking & study skills", "Fikrlash va o‘qish ko‘nikmalari"],
  ["career & everyday skills", "Karyera va kundalik ko‘nikmalar"],
]);

const categoryMetaMap = new Map([
  ["languages", { icon: "🗣️", color: "#245c45" }],
  ["software & it", { icon: "💻", color: "#1d4ed8" }],
  ["mathematics", { icon: "📐", color: "#7c3aed" }],
  ["chess & strategy", { icon: "♟️", color: "#374151" }],
  ["sciences & exam prep", { icon: "🔬", color: "#0f766e" }],
  ["business & finance", { icon: "📊", color: "#b45309" }],
  ["design & creativity", { icon: "🎨", color: "#be185d" }],
  ["world knowledge & humanities", { icon: "🌍", color: "#0369a1" }],
  ["thinking & study skills", { icon: "🧠", color: "#4338ca" }],
  ["career & everyday skills", { icon: "💼", color: "#15803d" }],
]);

export function getCategoryMeta(category) {
  const key = typeof category === "string" ? category.trim().toLocaleLowerCase() : "";
  return categoryMetaMap.get(key) || { icon: "📚", color: "#245c45" };
}
const difficultyUzbekLabels = new Map([
  ["beginner", "Boshlang‘ich"],
  ["intermediate", "O‘rta"],
  ["advanced", "Yuqori"],
]);

export function getLocalizedCourseText(item, field, language = "en") {
  const translated = item?.translations?.[language]?.[field];
  if (typeof translated === "string" && translated.trim()) {
    return translated.trim();
  }
  if (Array.isArray(translated) && translated.length) {
    return translated;
  }
  return item?.[field] ?? "";
}

export function getLocalizedCourseCategory(course, t) {
  const category =
    typeof course?.category === "string" ? course.category.trim() : "";
  if (!category) {
    return t ? t("course.category.general") : "Umumiy";
  }

  const translationKey = categoryTranslationKeys.get(category.toLocaleLowerCase());
  return translationKey
    ? t ? t(translationKey) : categoryUzbekLabels.get(category.toLocaleLowerCase())
    : category;
}

export function getCourseDifficulty(course, t) {
  const difficulty = course?.difficulty || course?.level;
  if (typeof difficulty !== "string") return "";
  const normalized = difficulty.trim();
  const translationKey = difficultyTranslationKeys.get(normalized.toLocaleLowerCase());
  return translationKey
    ? t ? t(translationKey) : difficultyUzbekLabels.get(normalized.toLocaleLowerCase())
    : normalized;
}

export function getCourseLessonCount(course) {
  if (Number.isFinite(course?.lessonCount)) return course.lessonCount;
  if (Array.isArray(course?.lessons)) return course.lessons.length;
  if (Array.isArray(course?.curriculum)) {
    return course.curriculum.reduce(
      (count, module) => count + (Array.isArray(module?.lessons) ? module.lessons.length : 0),
      0,
    );
  }
  return null;
}

export function getCourseDuration(course, t) {
  if (typeof course?.duration === "string" && course.duration.trim()) {
    return course.duration.trim();
  }

  const totalMinutes = Array.isArray(course?.curriculum)
    ? course.curriculum.reduce(
        (total, module) => total + (module?.lessons || []).reduce(
          (minutes, lesson) => minutes + (Number(lesson?.durationMinutes) || 0),
          0,
        ),
        0,
      )
    : Number(course?.durationMinutes) || 0;
  if (!totalMinutes) return "";

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hourLabel = t ? t("course.duration.hours") : "soat";
  const minuteLabel = t ? t("course.duration.minutes") : "daqiqa";
  if (hours && minutes) return `${hours} ${hourLabel} ${minutes} ${minuteLabel}`;
  if (hours) return `${hours} ${hourLabel}`;
  return `${minutes} ${minuteLabel}`;
}

export function formatCourseDate(value, language = "uz", options = {}) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  const locales = { uz: "uz-UZ", ru: "ru-RU", en: "en-US" };
  return date.toLocaleDateString(locales[language] || locales.uz, options);
}

const DEFAULT_COVER_POOL = [
  "/images/course-covers/languages.jpg",
  "/images/course-covers/web.jpg",
  "/images/course-covers/data.jpg",
  "/images/course-covers/math.jpg",
  "/images/course-covers/design.jpg",
  "/images/course-covers/chess.jpg",
  "/images/course-covers/business.jpg",
  "/images/course-covers/career.jpg",
  "/images/course-covers/science.jpg",
  "/images/course-covers/humanities.jpg",
  "/images/course-covers/marketing.jpg",
  "/images/course-covers/coding.jpg",
  "/images/course-covers/finance.jpg",
];

function hashCourseSeed(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getCourseCoverImage(course) {
  if (typeof course?.coverImage === "string" && course.coverImage.trim()) {
    const coverImage = course.coverImage.trim();
    if (/^[\da-f-]{36}\.(jpg|png|webp)$/i.test(coverImage)) {
      const apiBaseUrl = (
        import.meta.env.VITE_API_URL || "/api"
      ).replace(/\/+$/, "");
      const serverBaseUrl = apiBaseUrl.replace(/\/api$/i, "");
      return `${serverBaseUrl}/course-covers/${encodeURIComponent(coverImage)}`;
    }
    return coverImage;
  }

  const category = String(course?.category || "").toLocaleLowerCase();
  const title = String(course?.title || "").toLocaleLowerCase();
  const combined = `${category} ${title}`;

  if (/chess|shaxmat|strategy|strateg/.test(combined)) {
    return "/images/course-covers/chess.jpg";
  }
  if (/design|dizayn|ux|ui|creativ|ijod|art|brand|slide|presentation/.test(combined)) {
    return "/images/course-covers/design.jpg";
  }
  if (/marketing|brand|social media|seo|copywriting|advertis/.test(combined)) {
    return "/images/course-covers/marketing.jpg";
  }
  if (/software|coding|algorithm|backend|frontend|api|docker|database|git/.test(combined)) {
    return "/images/course-covers/coding.jpg";
  }
  if (/personal finance|invest|budget|saving|wallet|tax|accounting|moliya/.test(combined)) {
    return "/images/course-covers/finance.jpg";
  }
  if (/business|biznes|entrepreneur|management/.test(combined)) {
    return "/images/course-covers/business.jpg";
  }
  if (/career|karyera|resume|portfolio|interview|teamwork|time management|goal setting|productivity|everyday|kundalik/.test(combined)) {
    return "/images/course-covers/career.jpg";
  }
  if (/data|python|analytics|ai|excel|sheet|cloud|sql|machine learning/.test(combined)) {
    return "/images/course-covers/data.jpg";
  }
  if (/science|biology|kimyo|physics|fizika|chemistry|exam|imtihon|ielts|sat/.test(combined)) {
    return "/images/course-covers/science.jpg";
  }
  if (/math|matem|algebra|geometry|calculus|logic|thinking|study/.test(combined)) {
    return "/images/course-covers/math.jpg";
  }
  if (/technology|texnolog|program|development|dasturlash|web|software|\bit\b|code|docker|api/.test(combined)) {
    return "/images/course-covers/web.jpg";
  }
  if (/world|humanit|history|tarix|geograph|philosoph|culture|literature/.test(combined)) {
    return "/images/course-covers/humanities.jpg";
  }
  if (/language|til|english|ingliz|speaking|writing|communication/.test(combined)) {
    return "/images/course-covers/languages.jpg";
  }

  const seed = String(course?._id || course?.id || course?.title || category || "academia");
  return DEFAULT_COVER_POOL[hashCourseSeed(seed) % DEFAULT_COVER_POOL.length];
}
