import { Link } from "react-router-dom";
import {
  getCourseCoverImage,
  getCourseDifficulty,
  getCourseDuration,
  getCourseLessonCount,
  getLocalizedCourseCategory,
  getLocalizedCourseText,
} from "../utils/course.js";
import usePreferences from "../context/usePreferences.js";
import "./CourseCard.css";

function getInstructor(course) {
  return course.teacher && typeof course.teacher === "object"
    ? course.teacher.name
    : "";
}

export default function CourseCard({ course, enrolled = false }) {
  const { language, t } = usePreferences();
  const courseId = course._id || course.id;
  const localizedTitle = getLocalizedCourseText(course, "title", language);
  const localizedDescription = getLocalizedCourseText(course, "description", language);
  const category = getLocalizedCourseCategory(course, t);
  const difficulty = getCourseDifficulty(course, t);
  const instructor = getInstructor(course);
  const lessonCount = getCourseLessonCount(course);
  const duration = getCourseDuration(course, t);
  const studentCount = course.studentCount ?? course.enrollmentCount;
  const rating = course.rating ?? course.averageRating;
  const ratingCount = course.ratingCount ?? 0;
  const metadata = [
    lessonCount != null ? `${lessonCount} ${t("course.lessons")}` : "",
    duration || "",
    studentCount != null ? `${studentCount} ${t("course.students")}` : "",
  ].filter(Boolean);

  return (
    <article className="course-card">
      <Link
        className="course-card-image-link"
        to={`/courses/${encodeURIComponent(courseId)}`}
        aria-label={t("course.aboutThisCourse", { title: localizedTitle })}
      >
        <img
          className="course-card-image"
          src={getCourseCoverImage(course)}
          alt=""
          loading="lazy"
        />
        <span className="course-card-category">{category}</span>
        {difficulty && (
          <span className="course-card-level">{difficulty}</span>
        )}
      </Link>

      <div className="course-card-content">
        <div className="course-card-heading">
          <h3>{localizedTitle}</h3>
          <span
            className="course-card-rating"
            aria-label={rating != null ? `${t("course.ratingLabel")}: ${rating}` : undefined}
          >
            {rating != null ? `★ ${rating}${ratingCount ? ` (${ratingCount})` : ""}` : ""}
          </span>
        </div>
        <p className="course-card-description">{localizedDescription}</p>

        <div className="course-card-instructor">
          <span className="course-instructor-avatar" aria-hidden="true">
            {instructor ? instructor.trim().charAt(0).toLocaleUpperCase() : "—"}
          </span>
          <span>{instructor || t("course.instructorMissing")}</span>
        </div>

        <div className="course-card-footer">
          <div className="course-card-meta" aria-label={t("course.metaLabel")}>
            {metadata.length > 0
              ? metadata.map((item) => <span key={item}>{item}</span>)
              : <span>{t("course.detailsMissing")}</span>}
          </div>
          <Link
            className="course-card-action"
            to={`/courses/${encodeURIComponent(courseId)}`}
          >
            {enrolled ? t("course.continue") : t("course.view")}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
