import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import Button from "../components/Button";
import Navbar from "../components/Navbar";
import useAuth from "../context/useAuth.js";
import { getCourse } from "../api/courses.js";
import {
  enrollInCourse,
  getEnrollmentStatus,
} from "../api/enrollments.js";
import { getLocalizedCourseCategory } from "../utils/course.js";
import "./CourseDetail.css";

export default function CourseDetail() {
  const { courseId } = useParams();
  const location = useLocation();
  const { user, isLoading: isAuthLoading, request } = useAuth();

  const [result, setResult] = useState({ courseId: null, status: "loading" });
  const [enrollmentState, setEnrollmentState] = useState({
    courseId: null,
    status: "idle",
    enrolled: false,
    error: "",
  });
  const [isEnrolling, setIsEnrolling] = useState(false);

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
            message: requestError.message || "Kursni yuklab bo‘lmadi.",
          });
        }
      }
    }

    loadCourse();
    return () => controller.abort();
  }, [courseId]);

  useEffect(() => {
    if (
      currentResult.status !== "ready" ||
      isAuthLoading ||
      !user ||
      user.role !== "student"
    ) {
      return;
    }

    let active = true;
    setEnrollmentState({
      courseId,
      status: "loading",
      enrolled: false,
      error: "",
    });

    getEnrollmentStatus(request, courseId)
      .then((data) => {
        if (active) {
          setEnrollmentState({
            courseId,
            status: "ready",
            enrolled: data.enrolled,
            error: "",
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setEnrollmentState({
            courseId,
            status: "error",
            enrolled: false,
            error: requestError.message || "Yozilish holatini tekshirib bo‘lmadi.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [courseId, currentResult.status, isAuthLoading, request, user]);

  async function handleEnroll() {
    setIsEnrolling(true);
    setEnrollmentState((prev) => ({ ...prev, error: "" }));

    try {
      await enrollInCourse(request, courseId);
      setEnrollmentState({
        courseId,
        status: "ready",
        enrolled: true,
        error: "",
      });
    } catch (requestError) {
      if (requestError.status === 409) {
        setEnrollmentState({
          courseId,
          status: "ready",
          enrolled: true,
          error: "",
        });
      } else {
        setEnrollmentState((prev) => ({
          ...prev,
          courseId,
          error: requestError.message || "Kursga yozilib bo‘lmadi.",
        }));
      }
    } finally {
      setIsEnrolling(false);
    }
  }

  const category = currentResult.course
    ? getLocalizedCourseCategory(currentResult.course)
    : "";
  const isStudent = user?.role === "student";
  const currentEnrollment = enrollmentState.courseId === courseId
    ? enrollmentState
    : { status: "loading", enrolled: false, error: "" };

  return (
    <div className="course-detail-page">
      <Navbar />
      <main className="course-detail-main">
        <Link className="course-back-link" to="/#courses">
          Kurslarga qaytish
        </Link>

        {currentResult.status === "loading" && (
          <p className="course-detail-message" role="status">
            Kurs yuklanmoqda…
          </p>
        )}

        {currentResult.status === "error" && (
          <p className="course-detail-message course-detail-error" role="alert">
            {currentResult.message}
          </p>
        )}

        {currentResult.status === "notFound" && (
          <div className="course-detail-message">
            <h1>Kurs topilmadi</h1>
            <p>Kurs o‘chirilgan yoki havola noto‘g‘ri bo‘lishi mumkin.</p>
            <Link className="btn btn-secondary" to="/#courses">
              Mavjud kurslarni ko‘rish
            </Link>
          </div>
        )}

        {currentResult.status === "ready" && (
          <div className="course-detail-layout">
            <article className="course-detail-card">
              <span className="course-detail-category">{category}</span>
              <h1>{currentResult.course.title}</h1>
              <div className="course-detail-description">
                {currentResult.course.description}
              </div>
            </article>

            <aside className="course-enrollment-sidebar">
              <div className="course-enrollment-card">
                <h2>Kursga yozilish</h2>

                {isAuthLoading && (
                  <p className="course-enrollment-status" role="status">
                    Hisob tekshirilmoqda…
                  </p>
                )}

                {!isAuthLoading && !user && (
                  <div className="course-enrollment-guest">
                    <p>Kursga bepul yozilish uchun hisobingizga kiring.</p>
                    <Link
                      className="btn btn-primary course-enroll-btn"
                      to="/login"
                      state={{ from: location }}
                    >
                      Kirish va yozilish
                    </Link>
                  </div>
                )}

                {!isAuthLoading && user && !isStudent && (
                  <p className="course-enrollment-note">
                    Kursga yozilish faqat o‘quvchi hisoblari uchun mavjud.
                  </p>
                )}

                {!isAuthLoading && isStudent && (
                  <>
                    {currentEnrollment.error && (
                      <p className="course-enrollment-error" role="alert">
                        {currentEnrollment.error}
                      </p>
                    )}

                    {currentEnrollment.status === "loading" ? (
                      <p className="course-enrollment-status" role="status">
                        Yozilish holati tekshirilmoqda…
                      </p>
                    ) : currentEnrollment.enrolled ? (
                      <div className="course-enrolled-state">
                        <span className="course-enrolled-badge">
                          Siz ushbu kursga yozilgansiz
                        </span>
                        <Link
                          className="btn btn-secondary course-enroll-btn"
                          to="/dashboard"
                        >
                          Mening kurslarimni ko‘rish
                        </Link>
                      </div>
                    ) : (
                      <div className="course-enroll-actions">
                        <p className="course-enrollment-note">
                          Yozilganingizdan so‘ng kurs kabinetingizda saqlanadi.
                        </p>
                        <Button
                          type="button"
                          onClick={handleEnroll}
                          disabled={isEnrolling}
                          style={{ width: "100%" }}
                        >
                          {isEnrolling ? "Yozilmoqda…" : "Kursga bepul yozilish"}
                        </Button>
                      </div>
                    )}
                  </>
                )}

                <div className="course-sidebar-footer">
                  <Link className="course-detail-browse-link" to="/#courses">
                    Boshqa kurslarni ko‘rish
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
