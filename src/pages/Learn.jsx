import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import useAuth from "../context/useAuth.js";
import { getCourse } from "../api/courses.js";
import {
  getEnrollmentStatus,
  updateCourseProgress,
} from "../api/enrollments.js";
import {
  flattenCourseLessons,
  getEnrollmentProgress,
} from "../utils/course.js";
import "./Learn.css";

export default function Learn() {
  const { courseId, lessonId } = useParams();
  const navigate = useNavigate();
  const { request } = useAuth();

  const [courseState, setCourseState] = useState({
    courseId: null,
    status: "loading",
    course: null,
    message: "",
  });
  const [enrollmentState, setEnrollmentState] = useState({
    status: "loading",
    enrolled: false,
    enrollment: null,
    message: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const accessedLessonRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    getCourse(courseId, controller.signal)
      .then((course) => {
        if (!controller.signal.aborted) {
          setCourseState({ courseId, status: "ready", course, message: "" });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setCourseState({
            courseId,
            status: error.status === 404 ? "notFound" : "error",
            course: null,
            message: error.message || "Kursni yuklab bo‘lmadi.",
          });
        }
      });

    return () => controller.abort();
  }, [courseId]);

  useEffect(() => {
    let active = true;

    getEnrollmentStatus(request, courseId)
      .then((data) => {
        if (active) {
          setEnrollmentState({
            status: "ready",
            enrolled: data.enrolled,
            enrollment: data.enrollment,
            message: "",
          });
        }
      })
      .catch((error) => {
        if (active) {
          setEnrollmentState({
            status: "error",
            enrolled: false,
            enrollment: null,
            message:
              error.message || "Kursga yozilish holatini tekshirib bo‘lmadi.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [courseId, request]);

  const course = courseState.course;
  const lessons = useMemo(() => flattenCourseLessons(course), [course]);
  const currentLesson = useMemo(
    () => lessons.find((lesson) => String(lesson._id) === String(lessonId)) || null,
    [lessons, lessonId],
  );
  const currentIndex = currentLesson
    ? lessons.findIndex((lesson) => String(lesson._id) === String(currentLesson._id))
    : -1;
  const progress = getEnrollmentProgress(enrollmentState.enrollment, course);
  const completedLessons = enrollmentState.enrollment?.completedLessons || [];
  const isCompleted = currentLesson
    ? completedLessons.some((id) => String(id) === String(currentLesson._id))
    : false;

  const resumeLesson = useMemo(() => {
    const lastLessonId = enrollmentState.enrollment?.lastLessonId;
    return lessons.find(
      (lesson) => String(lesson._id) === String(lastLessonId),
    ) || lessons[0] || null;
  }, [lessons, enrollmentState.enrollment]);

  useEffect(() => {
    if (
      courseState.status === "ready" &&
      enrollmentState.status === "ready" &&
      enrollmentState.enrolled &&
      !currentLesson &&
      resumeLesson
    ) {
      navigate(
        `/learn/${encodeURIComponent(courseId)}/${encodeURIComponent(resumeLesson._id)}`,
        { replace: true },
      );
    }
  }, [
    courseId,
    courseState.status,
    currentLesson,
    enrollmentState.enrolled,
    enrollmentState.status,
    navigate,
    resumeLesson,
  ]);

  useEffect(() => {
    if (
      !currentLesson ||
      !enrollmentState.enrolled ||
      accessedLessonRef.current === String(currentLesson._id)
    ) {
      return;
    }

    accessedLessonRef.current = String(currentLesson._id);
    updateCourseProgress(request, courseId, {
      lessonId: currentLesson._id,
    })
      .then((data) => {
        setEnrollmentState((prev) => ({
          ...prev,
          enrollment: data.enrollment,
        }));
      })
      .catch(() => {
        accessedLessonRef.current = null;
      });
  }, [courseId, currentLesson, enrollmentState.enrolled, request]);

  async function toggleCompletion() {
    if (!currentLesson || isSaving) return;

    setIsSaving(true);
    setSaveError("");
    try {
      const data = await updateCourseProgress(request, courseId, {
        lessonId: currentLesson._id,
        completed: !isCompleted,
      });
      setEnrollmentState((prev) => ({
        ...prev,
        enrollment: data.enrollment,
      }));
    } catch (error) {
      setSaveError(error.message || "Jarayonni saqlab bo‘lmadi.");
    } finally {
      setIsSaving(false);
    }
  }

  function lessonHref(lesson) {
    return `/learn/${encodeURIComponent(courseId)}/${encodeURIComponent(lesson._id)}`;
  }

  if (courseState.status === "loading" || enrollmentState.status === "loading") {
    return (
      <div className="learn-page">
        <Navbar />
        <main className="learn-main">
          <div className="learn-loading" role="status">
            <div className="skeleton skeleton-learn-title" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line" />
            <span className="sr-only">Kurs yuklanmoqda…</span>
          </div>
        </main>
      </div>
    );
  }

  if (courseState.status === "notFound" || courseState.status === "error") {
    return (
      <div className="learn-page">
        <Navbar />
        <main className="learn-main">
          <div className="state-box" role="alert">
            <h1>Kursni ochib bo‘lmadi</h1>
            <p>{courseState.message}</p>
            <Link className="btn btn-secondary" to="/dashboard">
              Kabinetga qaytish
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (enrollmentState.status === "error") {
    return (
      <div className="learn-page">
        <Navbar />
        <main className="learn-main">
          <div className="state-box state-box-error" role="alert">
            <h1>Ma’lumotni yuklab bo‘lmadi</h1>
            <p>{enrollmentState.message}</p>
            <Link
              className="btn btn-secondary"
              to={`/courses/${encodeURIComponent(courseId)}`}
            >
              Kurs sahifasiga qaytish
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!enrollmentState.enrolled) {
    return (
      <div className="learn-page">
        <Navbar />
        <main className="learn-main">
          <div className="state-box">
            <h1>Kursga yozilmagansiz</h1>
            <p>
              Darslarni ochish va jarayonni saqlash uchun avval ushbu kursga
              bepul yoziling.
            </p>
            <Link
              className="btn btn-primary"
              to={`/courses/${encodeURIComponent(courseId)}`}
            >
              Kursga yozilish
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (lessons.length === 0) {
    return (
      <div className="learn-page">
        <Navbar />
        <main className="learn-main">
          <div className="state-box">
            <h1>O‘quv reja hali tayyor emas</h1>
            <p>
              O‘qituvchi bu kursga hali dars qo‘shmagan. Keyinroq qayta
              tekshiring.
            </p>
            <Link className="btn btn-secondary" to="/dashboard">
              Kabinetga qaytish
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="learn-page">
      <Navbar />
      <main className="learn-main">
        <div className="learn-topbar">
          <div className="learn-topbar-info">
            <Link
              className="learn-back-link"
              to={`/courses/${encodeURIComponent(courseId)}`}
            >
              <span aria-hidden="true">←</span> Kurs sahifasi
            </Link>
            <h1>{course.title}</h1>
          </div>
          <div className="learn-progress">
            <div className="learn-progress-label">
              <span>Kurs jarayoni</span>
              <strong>{progress.percent}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={progress.percent}
              aria-label="Kurs jarayoni"
            >
              <div
                className="progress-fill"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <span className="learn-progress-count">
              {progress.completedLessons} / {progress.totalLessons} dars tugatilgan
            </span>
          </div>
        </div>

        <div className="learn-layout">
          <aside className="learn-sidebar" aria-label="Kurs o‘quv rejasi">
            <h2>O‘quv reja</h2>
            {course.curriculum.map((section, sectionIndex) => (
              <div className="learn-module" key={section._id || sectionIndex}>
                <h3>
                  <span className="learn-module-index">
                    {String(sectionIndex + 1).padStart(2, "0")}
                  </span>
                  {section.title}
                </h3>
                <ul>
                  {(section.lessons || []).map((lesson) => {
                    const completed = completedLessons.some(
                      (id) => String(id) === String(lesson._id),
                    );
                    const active =
                      currentLesson &&
                      String(currentLesson._id) === String(lesson._id);

                    return (
                      <li key={lesson._id}>
                        <Link
                          className={`learn-lesson-link ${active ? "is-active" : ""} ${completed ? "is-completed" : ""}`}
                          to={lessonHref(lesson)}
                          aria-current={active ? "page" : undefined}
                        >
                          <span className="learn-lesson-status" aria-hidden="true">
                            {completed ? "✓" : ""}
                          </span>
                          <span className="learn-lesson-text">
                            <span>{lesson.title}</span>
                            {lesson.duration > 0 && (
                              <small>{lesson.duration} daqiqa</small>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                  {(section.lessons || []).length === 0 && (
                    <li className="learn-module-empty">Darslar qo‘shilmagan.</li>
                  )}
                </ul>
              </div>
            ))}
          </aside>

          <section className="learn-content" aria-live="polite">
            {currentLesson ? (
              <>
                <div className="learn-lesson-head">
                  <p className="learn-lesson-section">{currentLesson.sectionTitle}</p>
                  <h2>{currentLesson.title}</h2>
                  <div className="learn-lesson-meta">
                    <span>
                      {currentIndex + 1}-dars / {lessons.length}
                    </span>
                    {currentLesson.duration > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{currentLesson.duration} daqiqa</span>
                      </>
                    )}
                    {isCompleted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="learn-completed-label">Tugatilgan</span>
                      </>
                    )}
                  </div>
                  {currentLesson.description && (
                    <p className="learn-lesson-description">
                      {currentLesson.description}
                    </p>
                  )}
                </div>

                <div className="learn-lesson-body">
                  {currentLesson.content ? (
                    <p>{currentLesson.content}</p>
                  ) : (
                    <p className="learn-lesson-empty">
                      Bu dars uchun matn hali qo‘shilmagan. Tavsif bilan tanishing
                      va darsni tugatilgan deb belgilashingiz mumkin.
                    </p>
                  )}
                </div>

                {saveError && (
                  <p className="learn-save-error" role="alert">
                    {saveError}
                  </p>
                )}

                <div className="learn-actions">
                  <button
                    type="button"
                    className={`btn ${isCompleted ? "btn-secondary" : "btn-primary"}`}
                    onClick={toggleCompletion}
                    disabled={isSaving}
                    aria-busy={isSaving}
                  >
                    {isSaving
                      ? "Saqlanmoqda…"
                      : isCompleted
                        ? "Tugatilgan belgisini olib tashlash"
                        : "Darsni tugatdim"}
                  </button>
                  <span className="learn-actions-note">
                    Darsni tugatganingizda jarayon avtomatik saqlanadi.
                  </span>
                </div>

                <nav className="learn-pager" aria-label="Darslar orasida o‘tish">
                  {currentIndex > 0 ? (
                    <Link
                      className="learn-pager-link"
                      to={lessonHref(lessons[currentIndex - 1])}
                    >
                      <span className="learn-pager-label">Oldingi dars</span>
                      <span>{lessons[currentIndex - 1].title}</span>
                    </Link>
                  ) : (
                    <span />
                  )}
                  {currentIndex < lessons.length - 1 ? (
                    <Link
                      className="learn-pager-link learn-pager-next"
                      to={lessonHref(lessons[currentIndex + 1])}
                    >
                      <span className="learn-pager-label">Keyingi dars</span>
                      <span>{lessons[currentIndex + 1].title}</span>
                    </Link>
                  ) : (
                    <Link
                      className="learn-pager-link learn-pager-next"
                      to="/dashboard"
                    >
                      <span className="learn-pager-label">Kurs yakunlandi</span>
                      <span>Kabinetga qaytish</span>
                    </Link>
                  )}
                </nav>
              </>
            ) : (
              <div className="state-box">
                <h2>Dars tanlanmagan</h2>
                <p>Chapdagi o‘quv rejadan darsni tanlang.</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
