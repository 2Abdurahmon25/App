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
import {
  formatCourseDuration,
  getCourseDifficulty,
  getCourseDuration,
  getCourseInitials,
  getCourseLessonCount,
  getEnrollmentProgress,
  getLocalizedCourseCategory,
} from "../utils/course.js";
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
    enrollment: null,
    error: "",
  });
  const [isEnrolling, setIsEnrolling] = useState(false);

  const currentResult =
    result.courseId === courseId ? result : { status: "loading" };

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
      enrollment: null,
      error: "",
    });

    getEnrollmentStatus(request, courseId)
      .then((data) => {
        if (active) {
          setEnrollmentState({
            courseId,
            status: "ready",
            enrolled: data.enrolled,
            enrollment: data.enrollment,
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
            enrollment: null,
            error:
              requestError.message || "Yozilish holatini tekshirib bo‘lmadi.",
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
      const enrollment = await enrollInCourse(request, courseId);
      setEnrollmentState({
        courseId,
        status: "ready",
        enrolled: true,
        enrollment,
        error: "",
      });
    } catch (requestError) {
      if (requestError.status === 409) {
        setEnrollmentState((prev) => ({
          ...prev,
          courseId,
          status: "ready",
          enrolled: true,
          error: "",
        }));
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

  const course = currentResult.course;
  const isStudent = user?.role === "student";
  const currentEnrollment =
    enrollmentState.courseId === courseId
      ? enrollmentState
      : { status: "loading", enrolled: false, enrollment: null, error: "" };

  return (
    <div className="course-detail-page">
      <Navbar />
      <main className="course-detail-main">
        <Link className="course-back-link" to="/#courses">
          <span aria-hidden="true">←</span> Kurslarga qaytish
        </Link>

        {currentResult.status === "loading" && (
          <div className="course-detail-skeleton" role="status">
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-text" />
            <div className="skeleton skeleton-text short" />
            <span className="sr-only">Kurs yuklanmoqda…</span>
          </div>
        )}

        {currentResult.status === "error" && (
          <div className="state-box state-box-error" role="alert">
            <h1>Kursni yuklab bo‘lmadi</h1>
            <p>{currentResult.message}</p>
            <Link className="btn btn-secondary" to="/#courses">
              Kurslarga qaytish
            </Link>
          </div>
        )}

        {currentResult.status === "notFound" && (
          <div className="state-box">
            <h1>Kurs topilmadi</h1>
            <p>Kurs o‘chirilgan yoki havola noto‘g‘ri bo‘lishi mumkin.</p>
            <Link className="btn btn-secondary" to="/#courses">
              Mavjud kurslarni ko‘rish
            </Link>
          </div>
        )}

        {currentResult.status === "ready" && (
          <div className="course-detail-layout">
            <div className="course-detail-content">
              <header className="course-detail-hero">
                <div className="course-detail-badges">
                  <span className="badge">{getLocalizedCourseCategory(course)}</span>
                  <span className="badge badge-outline">
                    {getCourseDifficulty(course)}
                  </span>
                  <span className="badge badge-warm">Bepul</span>
                </div>
                <h1>{course.title}</h1>
                <p className="course-detail-summary">{course.description}</p>
                <div className="course-detail-meta">
                  <span>{getCourseLessonCount(course)} ta dars</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatCourseDuration(getCourseDuration(course))}</span>
                  <span aria-hidden="true">·</span>
                  <span>{course.teacherName || "EduFlow o‘qituvchisi"}</span>
                </div>
              </header>

              <section className="course-detail-section" aria-labelledby="outcomes-title">
                <h2 id="outcomes-title">Nimalarni o‘rganasiz</h2>
                {Array.isArray(course.learningOutcomes) &&
                course.learningOutcomes.length > 0 ? (
                  <ul className="course-detail-checklist">
                    {course.learningOutcomes.map((outcome) => (
                      <li key={outcome}>
                        <span className="course-detail-check" aria-hidden="true">✓</span>
                        {outcome}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="course-detail-muted">
                    O‘qituvchi hali o‘rganish natijalarini qo‘shmagan. Kurs
                    tavsifi orqali mazmun bilan tanishing.
                  </p>
                )}
              </section>

              <section className="course-detail-section" aria-labelledby="requirements-title">
                <h2 id="requirements-title">Talablar</h2>
                {Array.isArray(course.requirements) &&
                course.requirements.length > 0 ? (
                  <ul className="course-detail-list">
                    {course.requirements.map((requirement) => (
                      <li key={requirement}>{requirement}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="course-detail-muted">
                    Maxsus talablar yo‘q. Boshlash uchun qiziquvchanlik yetarli.
                  </p>
                )}
              </section>

              <section className="course-detail-section" aria-labelledby="curriculum-title">
                <div className="course-detail-section-head">
                  <h2 id="curriculum-title">O‘quv reja</h2>
                  {Array.isArray(course.curriculum) && course.curriculum.length > 0 && (
                    <span className="course-detail-curriculum-count">
                      {course.curriculum.length} ta bo‘lim ·{" "}
                      {getCourseLessonCount(course)} ta dars
                    </span>
                  )}
                </div>

                {Array.isArray(course.curriculum) && course.curriculum.length > 0 ? (
                  <div className="course-curriculum">
                    {course.curriculum.map((section, index) => (
                      <details
                        className="course-curriculum-section"
                        key={section._id || `${section.title}-${index}`}
                        open={index === 0}
                      >
                        <summary>
                          <span className="course-curriculum-index">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="course-curriculum-section-title">
                            {section.title}
                          </span>
                          <span className="course-curriculum-section-count">
                            {(section.lessons || []).length} ta dars
                          </span>
                        </summary>
                        <ul className="course-curriculum-lessons">
                          {(section.lessons || []).length > 0 ? (
                            section.lessons.map((lesson) => (
                              <li key={lesson._id}>
                                <span className="course-curriculum-lesson-title">
                                  {lesson.title}
                                </span>
                                {lesson.duration > 0 && (
                                  <span className="course-curriculum-lesson-time">
                                    {lesson.duration} daqiqa
                                  </span>
                                )}
                              </li>
                            ))
                          ) : (
                            <li className="course-curriculum-empty">
                              Bu bo‘limga hali dars qo‘shilmagan.
                            </li>
                          )}
                        </ul>
                      </details>
                    ))}
                  </div>
                ) : (
                  <p className="course-detail-muted">
                    O‘qituvchi hali o‘quv rejani qo‘shmagan. Kursga yozilgach,
                    mavjud darslar shu yerda ko‘rinadi.
                  </p>
                )}
              </section>

              <section className="course-detail-section" aria-labelledby="instructor-title">
                <h2 id="instructor-title">O‘qituvchi</h2>
                <div className="course-instructor">
                  <span className="course-instructor-avatar" aria-hidden="true">
                    {(course.teacherName || "E").charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <strong>{course.teacherName || "EduFlow o‘qituvchisi"}</strong>
                    <p>EduFlow platformasidagi kurs muallifi.</p>
                  </div>
                </div>
              </section>
            </div>

            <aside className="course-enrollment-sidebar">
              <div className="course-enrollment-card">
                <div className="course-enrollment-cover" aria-hidden="true">
                  {course.thumbnail ? (
                    <img src={course.thumbnail} alt="" />
                  ) : (
                    <span>{getCourseInitials(course)}</span>
                  )}
                </div>

                <div className="course-enrollment-price">
                  <strong>Bepul</strong>
                  <span>To‘lov talab qilinmaydi</span>
                </div>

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
                    <Link className="course-enrollment-secondary" to="/create-account">
                      Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting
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
                        {(() => {
                          const progress = getEnrollmentProgress(
                            currentEnrollment.enrollment,
                            course,
                          );
                          return (
                            <>
                              <div className="course-enrollment-progress">
                                <div className="course-enrollment-progress-label">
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
                                <span className="course-enrollment-progress-note">
                                  {progress.completedLessons} / {progress.totalLessons} dars
                                  tugatilgan
                                </span>
                              </div>
                              <Link
                                className="btn btn-primary course-enroll-btn"
                                to={`/learn/${encodeURIComponent(courseId)}`}
                              >
                                O‘qishni davom ettirish
                              </Link>
                            </>
                          );
                        })()}
                      </div>
                    ) : (
                      <div className="course-enroll-actions">
                        <p className="course-enrollment-note">
                          Yozilganingizdan so‘ng barcha darslar va jarayon
                          kuzatuvi ochiladi.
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

                <dl className="course-enrollment-facts">
                  <div>
                    <dt>Daraja</dt>
                    <dd>{getCourseDifficulty(course)}</dd>
                  </div>
                  <div>
                    <dt>Darslar</dt>
                    <dd>{getCourseLessonCount(course)} ta</dd>
                  </div>
                  <div>
                    <dt>Davomiylik</dt>
                    <dd>{formatCourseDuration(getCourseDuration(course))}</dd>
                  </div>
                  <div>
                    <dt>Kirish</dt>
                    <dd>Bepul</dd>
                  </div>
                </dl>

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
