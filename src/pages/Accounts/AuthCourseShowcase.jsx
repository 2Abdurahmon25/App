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

let showcaseCourseRequest;

function getShowcaseCourses() {
  if (!showcaseCourseRequest) {
    showcaseCourseRequest = getCoursesCatalog({
      page: 1,
      limit: 12,
      sort: "newest",
    }).then((result) => result.courses);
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
        <p className="auth-course-instructor">
          {instructor || "EduFlow kursi"}
        </p>
        {lessonCount != null && (
          <p className="auth-course-lessons">{lessonCount} {t("course.lessons")}</p>
        )}
      </div>
    </article>
  );
}

function CourseSkeleton() {
  return (
    <div className="auth-course-skeletons" role="status" aria-label="Kurslar yuklanmoqda">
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
  const [courses, setCourses] = useState([]);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let active = true;

    getShowcaseCourses()
      .then((items) => {
        if (!active) return;
        setCourses(items);
        setState(items.length ? "ready" : "empty");
      })
      .catch(() => {
        if (active) setState("error");
      });

    return () => {
      active = false;
    };
  }, []);

  const canScroll = courses.length >= 3;
  const courseList = (duplicate = false) => (
    <div
      className={`auth-course-list${duplicate ? " auth-course-list--duplicate" : ""}`}
      aria-hidden={duplicate || undefined}
    >
      {courses.map((course, index) => (
        <CourseCardPreview
          course={course}
          key={`${course._id || course.id || course.title}-${index}`}
        />
      ))}
    </div>
  );

  return (
    <aside className="auth-showcase" aria-label="EduFlow kurslar vitrinasi">
      <div className="auth-showcase-glow" aria-hidden="true" />
      <div className="auth-showcase-inner">
        <a className="auth-showcase-brand" href="/" aria-label="EduFlow bosh sahifasi">
          edu<span>.</span>
        </a>
        <div className="auth-showcase-heading">
          <p className="auth-showcase-eyebrow">BILIMGA YO‘L SHU YERDAN</p>
          <h2>Keyingi maqsadingizga bugun yaqinlashing.</h2>
          <p className="auth-showcase-description">
            O‘zingizga mos kursni toping va yangi ko‘nikmalar sari ilk qadamni qo‘ying.
          </p>
        </div>

        <div className={`auth-course-window${canScroll ? " is-scrollable" : ""}`}>
          {state === "loading" && <CourseSkeleton />}
          {state === "ready" && (
            <div
              className={`auth-course-track${canScroll ? " is-animated" : " is-static"}`}
              style={canScroll
                ? { "--auth-scroll-duration": `${courses.length * 4.5}s` }
                : undefined}
            >
              {courseList()}
              {canScroll && courseList(true)}
            </div>
          )}
          {state === "empty" && (
            <div className="auth-course-empty">
              <span className="auth-course-empty-icon" aria-hidden="true">✦</span>
              <h2>Kurslar tez orada shu yerda</h2>
              <p>Yangi imkoniyatlar paydo bo‘lganda, ularni shu sahifada ko‘rasiz.</p>
            </div>
          )}
          {state === "error" && (
            <div className="auth-course-empty">
              <span className="auth-course-empty-icon" aria-hidden="true">↗</span>
              <h2>O‘rganish uchun joy doim bor</h2>
              <p>Kurslarni hozircha yuklay olmadik. Hisobingizga bemalol kirishingiz mumkin.</p>
            </div>
          )}
        </div>
        <p className="auth-showcase-footnote">
          Yangi bilimlar — yangi imkoniyatlar.
        </p>
      </div>
    </aside>
  );
}
