import { Link } from "react-router-dom";
import {
  getCourseCoverImage,
  getCourseDifficulty,
  getCourseDuration,
  getCourseLessonCount,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./CourseCard.css";

function getInstructor(course) {
  return course.teacher && typeof course.teacher === "object"
    ? course.teacher.name
    : "";
}

export default function CourseCard({ course, enrolled = false }) {
  const courseId = course._id || course.id;
  const category = getLocalizedCourseCategory(course);
  const difficulty = getCourseDifficulty(course);
  const instructor = getInstructor(course);
  const lessonCount = getCourseLessonCount(course);
  const duration = getCourseDuration(course);
  const studentCount = course.studentCount ?? course.enrollmentCount;
  const rating = course.rating ?? course.averageRating;
  const metadata = [
    lessonCount != null ? `${lessonCount} ta dars` : "",
    duration || "",
    studentCount != null ? `${studentCount} nafar tinglovchi` : "",
  ].filter(Boolean);

  return (
    <article className="course-card">
      <Link
        className="course-card-image-link"
        to={`/courses/${encodeURIComponent(courseId)}`}
        aria-label={`${course.title} kursi haqida`}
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
          <h3>{course.title}</h3>
          <span className="course-card-rating" aria-label={rating != null ? `Reyting: ${rating}` : undefined}>
            {rating != null ? `★ ${rating}` : ""}
          </span>
        </div>
        <p className="course-card-description">{course.description}</p>

        <div className="course-card-instructor">
          <span className="course-instructor-avatar" aria-hidden="true">
            {instructor ? instructor.trim().charAt(0).toLocaleUpperCase() : "—"}
          </span>
          <span>{instructor || "O‘qituvchi haqida ma’lumot yo‘q"}</span>
        </div>

        <div className="course-card-footer">
          <div className="course-card-meta" aria-label="Kurs ma’lumotlari">
            {metadata.length > 0
              ? metadata.map((item) => <span key={item}>{item}</span>)
              : <span>Kurs tafsilotlari e’lon qilinmagan</span>}
          </div>
          <Link
            className="course-card-action"
            to={`/courses/${encodeURIComponent(courseId)}`}
          >
            {enrolled ? "O‘qishni davom ettirish" : "Kursni ko‘rish"}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
