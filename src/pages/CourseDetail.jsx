import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { getCourse } from "../api/courses.js";
import "./CourseDetail.css";

export default function CourseDetail() {
  const { courseId } = useParams();
  const [result, setResult] = useState({ courseId: null, status: "loading" });
  const currentResult = result.courseId === courseId
    ? result
    : { status: "loading" };

  useEffect(() => {
    const controller = new AbortController();

    async function loadCourse() {
      try {
        const course = await getCourse(courseId, controller.signal);
        if (!controller.signal.aborted) {
          setResult({ courseId, status: "ready", course });
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setResult({
            courseId,
            status: requestError.status === 404 ? "notFound" : "error",
            message: requestError.message || "Course could not be loaded.",
          });
        }
      }
    }

    loadCourse();
    return () => controller.abort();
  }, [courseId]);

  const category =
    typeof currentResult.course?.category === "string" &&
    currentResult.course.category.trim()
      ? currentResult.course.category.trim()
      : "General";

  return (
    <div className="course-detail-page">
      <Navbar />
      <main className="course-detail-main">
        <Link className="course-back-link" to="/#courses">
          <span aria-hidden="true">←</span> Back to courses
        </Link>

        {currentResult.status === "loading" && (
          <p className="course-detail-message" role="status">
            Loading course…
          </p>
        )}

        {currentResult.status === "error" && (
          <p className="course-detail-message course-detail-error" role="alert">
            {currentResult.message}
          </p>
        )}

        {currentResult.status === "notFound" && (
          <div className="course-detail-message">
            <h1>Course not found</h1>
            <p>This course may have been removed or the link may be incorrect.</p>
            <Link to="/#courses">Browse available courses</Link>
          </div>
        )}

        {currentResult.status === "ready" && (
          <article className="course-detail-card">
            <span className="course-detail-category">{category}</span>
            <p className="course-detail-eyebrow">COURSE OVERVIEW</p>
            <h1>{currentResult.course.title}</h1>
            <div className="course-detail-description">
              {currentResult.course.description}
            </div>
            <Link className="course-detail-browse-link" to="/#courses">
              Explore more courses
            </Link>
          </article>
        )}
      </main>
    </div>
  );
}
