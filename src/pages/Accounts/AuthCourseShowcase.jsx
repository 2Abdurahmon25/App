import { useEffect, useState } from "react";
import usePreferences from "../../context/usePreferences.js";
import { getCoursesCatalog } from "../../api/courses.js";
import {
  getCourseCoverImage,
  getCourseDifficulty,
  getCourseLessonCount,
  getLocalizedCourseCategory,
} from "../../utils/course.js";
import "./AuthCourseShowcase.css";

const FALLBACK_SHOWCASE_COURSES = [
  {
    id: "fallback-languages",
    title: "Ingliz tili: Kundalik muloqot",
    description: "So‘zlashuv, talaffuz va amaliy dialoglar orqali ingliz tilini tez o‘rganing.",
    category: "Languages",
    difficulty: "Beginner",
    lessonCount: 18,
    teacher: { name: "Academia Team" },
  },
  {
    id: "fallback-web",
    title: "Veb dasturlash asoslari: HTML, CSS va JS",
    description: "Noldan zamonaviy, moslashuvchan veb-saytlar va ilovalar yaratishni o‘rganing.",
    category: "Web Development",
    difficulty: "Beginner",
    lessonCount: 24,
    teacher: { name: "Academia Team" },
  },
  {
    id: "fallback-python",
    title: "Python bilan ma’lumotlar tahlili",
    description: "Ma’lumotlarni qayta ishlash, grafiklar chizish va real loyihalar ustida ishlang.",
    category: "Data Science",
    difficulty: "Intermediate",
    lessonCount: 20,
    teacher: { name: "Academia Team" },
  },
  {
    id: "fallback-math",
    title: "Amaliy matematika: Foizlar va algebra",
    description: "Kundalik va imtihon masalalarini sodda hamda mantiqiy usulda yeching.",
    category: "Mathematics",
    difficulty: "Beginner",
    lessonCount: 16,
    teacher: { name: "Academia Team" },
  },
  {
    id: "fallback-chess",
    title: "Shaxmat strategiyasi va taktikasi",
    description: "Interaktiv taxtada kombinatsiyalar, debutlar va endshpillarni mashq qiling.",
    category: "Chess",
    difficulty: "Intermediate",
    lessonCount: 14,
    teacher: { name: "Academia Team" },
  },
  {
    id: "fallback-design",
    title: "UI/UX dizayn: Interfeys asoslari",
    description: "Foydalanuvchiga qulay, toza va zamonaviy interfeyslar loyihalashni o‘zlashtiring.",
    category: "Design",
    difficulty: "Beginner",
    lessonCount: 15,
    teacher: { name: "Academia Team" },
  },
];

let showcaseCourseRequest;

function getShowcaseCourses() {
  if (!showcaseCourseRequest) {
    showcaseCourseRequest = getCoursesCatalog({
      page: 1,
      limit: 12,
      sort: "newest",
    })
      .then((result) => (result.courses?.length ? result.courses : FALLBACK_SHOWCASE_COURSES))
      .catch(() => FALLBACK_SHOWCASE_COURSES);
  }
  return showcaseCourseRequest;
}

function CourseCardPreview({ course }) {
  const { t } = usePreferences();
  const instructor = course.teacher && typeof course.teacher === "object"
    ? course.teacher.name
    : "";
  const lessonCount = getCourseLessonCount(course);

  return (
    <article className="auth-course-card">
      <div className="auth-course-thumbnail">
        <img
          src={getCourseCoverImage(course)}
          alt=""
          loading="lazy"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      </div>
      <div className="auth-course-details">
        <div className="auth-course-tags">
          <span>{getLocalizedCourseCategory(course, t)}</span>
          {getCourseDifficulty(course, t) && (
            <span>{getCourseDifficulty(course, t)}</span>
          )}
        </div>
        <h3>{course.title}</h3>
        {course.description && (
          <p className="auth-course-description">{course.description}</p>
        )}
        <div className="auth-course-meta">
          <span className="auth-course-instructor">
            {instructor || t("auth.showcaseInstructorMissing")}
          </span>
          {lessonCount != null && (
            <span className="auth-course-lessons">{lessonCount} {t("course.lessons")}</span>
          )}
        </div>
      </div>
    </article>
  );
}

function CourseSkeleton() {
  const { t } = usePreferences();

  return (
    <div className="auth-course-skeletons" role="status" aria-label={t("auth.showcaseLoading")}>
      {[0, 1, 2].map((item) => (
        <div className="auth-course-skeleton" key={item}>
          <span />
          <div>
            <span />
            <span />
            <span />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AuthCourseShowcase() {
  const { t } = usePreferences();
  const [courses, setCourses] = useState([]);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let active = true;

    getShowcaseCourses()
      .then((items) => {
        if (!active) return;
        const list = items?.length ? items : FALLBACK_SHOWCASE_COURSES;
        setCourses(list);
        setState("ready");
      })
      .catch(() => {
        if (!active) return;
        setCourses(FALLBACK_SHOWCASE_COURSES);
        setState("ready");
      });

    return () => {
      active = false;
    };
  }, []);

  const canScroll = courses.length >= 2;
  const makeLane = (offset) => {
    if (!courses.length) return [];
    const rotated = [...courses.slice(offset), ...courses.slice(0, offset)];
    return rotated.length < 4 ? [...rotated, ...rotated] : rotated;
  };
  const safeLaneOne = makeLane(0);
  const safeLaneTwo = makeLane(1 % Math.max(courses.length, 1));
  const safeLaneThree = makeLane(2 % Math.max(courses.length, 1));
  const safeLaneFour = makeLane(3 % Math.max(courses.length, 1));
  const safeLaneFive = makeLane(4 % Math.max(courses.length, 1));
  const safeLaneSix = makeLane(5 % Math.max(courses.length, 1));

  const renderLane = (items, direction, laneKey) => {
    const laneList = (duplicate = false) => (
      <div
        className={`auth-course-list${duplicate ? " auth-course-list--duplicate" : ""}`}
        aria-hidden={duplicate || undefined}
      >
        {items.map((course, index) => (
          <CourseCardPreview
            course={course}
            key={`${laneKey}-${course._id || course.id || course.title}-${index}`}
          />
        ))}
      </div>
    );

    return (
      <div
        className={`auth-course-track auth-course-track--${direction}${canScroll ? " is-animated" : " is-static"}`}
        style={canScroll
          ? { "--auth-scroll-duration": `${Math.max(items.length, 4) * 7.5}s` }
          : undefined}
      >
        {laneList()}
        {canScroll && laneList(true)}
      </div>
    );
  };

  return (
    <aside className="auth-showcase" aria-label={t("auth.showcaseLabel")}>
      <div className="auth-showcase-glow" aria-hidden="true" />
      <div className="auth-showcase-inner">
        <div className={`auth-course-window${canScroll ? " is-scrollable" : ""}`}>
          {state === "loading" && <CourseSkeleton />}
          {state === "ready" && (
            <div className="auth-course-lanes">
              {renderLane(safeLaneOne, "up", "lane1")}
              {renderLane(safeLaneTwo, "down", "lane2")}
              {renderLane(safeLaneThree, "up", "lane3")}
              {renderLane(safeLaneFour, "down", "lane4")}
              {renderLane(safeLaneFive, "up", "lane5")}
              {renderLane(safeLaneSix, "down", "lane6")}
            </div>
          )}
          {state === "empty" && (
            <div className="auth-course-empty">
              <span className="auth-course-empty-icon" aria-hidden="true">✦</span>
              <h2>{t("auth.showcaseEmptyTitle")}</h2>
              <p>{t("auth.showcaseEmptyDescription")}</p>
            </div>
          )}
          {state === "error" && (
            <div className="auth-course-empty">
              <span className="auth-course-empty-icon" aria-hidden="true">↗</span>
              <h2>{t("auth.showcaseErrorTitle")}</h2>
              <p>{t("auth.showcaseErrorDescription")}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
