import { Link } from "react-router-dom";
import {
  formatCourseDuration,
  getCourseDifficulty,
  getCourseDuration,
  getCourseInitials,
  getCourseLessonCount,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./CourseCard.css";

export default function CourseCard({ course, progress = null, footerLabel }) {
  const category = getLocalizedCourseCategory(course);
  const lessonCount = getCourseLessonCount(course);
  const duration = formatCourseDuration(getCourseDuration(course));
  const difficulty = getCourseDifficulty(course);
  const courseHref = `/courses/${encodeURIComponent(course._id)}`;

  return (
    <article className="course-card">
      <Link
        className="course-card-media"
        to={courseHref}
        tabIndex={-1}
        aria-hidden="true"
      >
        {course.thumbnail ? (
          <img
            className="course-card-image"
            src={course.thumbnail}
            alt=""
            loading="lazy"
          />
        ) : (
          <span className="course-card-fallback">
            <span className="course-card-initials">
              {getCourseInitials(course)}
            </span>
            <span className="course-card-fallback-label">{category}</span>
          </span>
        )}
      </Link>

      <div className="course-card-body">
        <div className="course-card-badges">
          <span className="badge">{category}</span>
          <span className="badge badge-outline">{difficulty}</span>
          <span className="badge badge-warm">Bepul</span>
        </div>

        <h3 className="course-card-title">
          <Link to={courseHref}>{course.title}</Link>
        </h3>
        <p className="course-card-description">{course.description}</p>

        <div className="course-card-meta" aria-label="Kurs ma’lumotlari">
          <span>{lessonCount > 0 ? `${lessonCount} ta dars` : "Darslar qo‘shilmoqda"}</span>
          <span aria-hidden="true">·</span>
          <span>{duration}</span>
        </div>

        {progress && (
          <div className="course-card-progress">
            <div className="course-card-progress-label">
              <span>Jarayon</span>
              <strong>{progress.percent}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={progress.percent}
            >
              <div
                className="progress-fill"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        <Link className="course-card-link" to={courseHref}>
          {footerLabel || "Kursni ko‘rish"}
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}
