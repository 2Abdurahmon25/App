import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import Button from "../components/Button.jsx";
import Navbar from "../components/Navbar.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import { getCourse } from "../api/courses.js";
import { getCourseQuizzes } from "../api/learning.js";
import {
  enrollInCourse,
  getEnrollmentStatus,
  toggleLessonProgress,
} from "../api/enrollments.js";
import {
  getCourseCoverImage,
  getCourseDifficulty,
  getCourseDuration,
  getCourseLessonCount,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./CourseDetail.css";

function getCourseInstructor(course) {
  return course.teacher && typeof course.teacher === "object"
    ? course.teacher.name || ""
    : "";
}

function getCourseObjectives(course) {
  const objectives = course.learningObjectives || course.objectives;
  return Array.isArray(objectives)
    ? objectives
      .map((item) => typeof item === "string" ? item : item?.title)
      .filter((item) => typeof item === "string" && item.trim())
    : [];
}

function getCourseModules(course, t) {
  if (Array.isArray(course.curriculum) && course.curriculum.length > 0) {
    return course.curriculum.map((module) => (
      typeof module === "string"
        ? { title: module, description: "", lessons: [] }
        : {
            title: module?.title || t("courseDetail.module"),
            description: module?.description || "",
            lessons: Array.isArray(module?.lessons) ? module.lessons : [],
          }
    ));
  }
  if (Array.isArray(course.lessons) && course.lessons.length > 0) {
    return [{
      title: t("courseDetail.courseLessons"),
      description: "",
      lessons: course.lessons,
    }];
  }
  return [];
}

export default function CourseDetail() {
  const { courseId } = useParams();
  const location = useLocation();
  const { user, accessToken, isLoading: isAuthLoading, request } = useAuth();
  const { t } = usePreferences();
  const [result, setResult] = useState({ courseId: null, status: "loading" });
  const [enrollmentState, setEnrollmentState] = useState({
    courseId: null,
    status: "idle",
    enrolled: false,
    enrollment: null,
    error: "",
  });
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [enrollmentRetry, setEnrollmentRetry] = useState(0);
  const [updatingLessonId, setUpdatingLessonId] = useState("");
  const [progressError, setProgressError] = useState("");
  const [courseQuizzes, setCourseQuizzes] = useState([]);
  const [courseQuizzesError, setCourseQuizzesError] = useState("");

  const currentResult = result.courseId === courseId
    ? result
    : { status: "loading" };

  useEffect(() => {
    const controller = new AbortController();

    async function loadCourse() {
      try {
        const course = await getCourse(courseId, controller.signal, accessToken);
        if (!controller.signal.aborted) {
          setResult({ courseId, status: "ready", course });
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setResult({
            courseId,
            status: requestError.status === 404 ? "notFound" : "error",
            message: requestError.message || t("courseDetail.loadError"),
          });
        }
      }
    }

    loadCourse();
    return () => controller.abort();
  }, [courseId, accessToken, t]);

  useEffect(() => {
    if (
      currentResult.status !== "ready"
      || isAuthLoading
      || !user
      || user.role !== "student"
    ) {
      return undefined;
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
            error: requestError.message || t("courseDetail.enrollmentStatusFailed"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [courseId, currentResult.status, isAuthLoading, request, user, enrollmentRetry, t]);

  async function handleEnroll() {
    if (isEnrolling) return;
    setIsEnrolling(true);
    setEnrollmentState((previous) => ({ ...previous, error: "" }));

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
        setEnrollmentState({
          courseId,
          status: "loading",
          enrolled: false,
          enrollment: null,
          error: "",
        });
        setEnrollmentRetry((count) => count + 1);
      } else {
        setEnrollmentState((previous) => ({
          ...previous,
          courseId,
          error: requestError.message || t("courseDetail.enrollmentFailed"),
        }));
      }
    } finally {
      setIsEnrolling(false);
    }
  }

  const course = currentResult.course;
  const isStudent = user?.role === "student";
  const currentEnrollment = enrollmentState.courseId === courseId
    ? enrollmentState
    : { status: "loading", enrolled: false, enrollment: null, error: "" };
  useEffect(() => {
    if (!isStudent || !currentEnrollment.enrolled) {
      setCourseQuizzes([]);
      setCourseQuizzesError("");
      return undefined;
    }

    let active = true;
    getCourseQuizzes(request, courseId)
      .then((data) => {
        if (active) {
          setCourseQuizzes((data.quizzes || []).filter((quiz) => !quiz.lesson));
          setCourseQuizzesError("");
        }
      })
      .catch((requestError) => {
        if (active) setCourseQuizzesError(requestError.message || t("courseDetail.quizLoadFailed"));
      });
    return () => {
      active = false;
    };
  }, [courseId, currentEnrollment.enrolled, isStudent, request, t]);
  const instructor = course ? getCourseInstructor(course) : "";
  const objectives = useMemo(
    () => course ? getCourseObjectives(course) : [],
    [course],
  );
  const modules = useMemo(
    () => course ? getCourseModules(course, t) : [],
    [course, t],
  );
  const lessonCount = course ? getCourseLessonCount(course) : null;
  const allCourseLessonIds = new Set(
    modules.flatMap((module) => module.lessons)
      .filter((lesson) => typeof lesson === "object" && lesson?._id)
      .map((lesson) => String(lesson._id)),
  );
  const completedLessonIds = new Set(
    (currentEnrollment.enrollment?.completedLessons || [])
      .map(String)
      .filter((lessonId) => allCourseLessonIds.has(lessonId)),
  );
  const completedLessonCount = completedLessonIds.size;
  const courseFacts = course
    ? [
        lessonCount != null ? `${lessonCount} ${t("course.lessons")}` : "",
        getCourseDuration(course, t),
        getCourseDifficulty(course, t),
        course.studentCount != null ? `${course.studentCount} ${t("course.students")}` : "",
        course.rating != null ? `★ ${course.rating}` : "",
      ].filter(Boolean)
    : [];

  async function handleLessonProgress(lessonId, completed) {
    if (!currentEnrollment.enrollment || updatingLessonId) return;

    const previousEnrollment = currentEnrollment.enrollment;
    const nextCompleted = new Set(
      (previousEnrollment.completedLessons || [])
        .map(String)
        .filter((id) => allCourseLessonIds.has(id)),
    );
    if (completed) nextCompleted.add(String(lessonId));
    else nextCompleted.delete(String(lessonId));

    const total = modules.reduce((count, module) => count + module.lessons.length, 0);
    const completedCount = nextCompleted.size;
    const progressPercent = total
      ? Math.round((completedCount / total) * 100)
      : 0;
    const optimisticEnrollment = {
      ...previousEnrollment,
      completedLessons: Array.from(nextCompleted),
      progressPercent,
      status: total > 0 && completedCount === total ? "completed" : "active",
    };

    setProgressError("");
    setUpdatingLessonId(String(lessonId));
    setEnrollmentState((previous) => ({
      ...previous,
      enrollment: optimisticEnrollment,
    }));

    try {
      const enrollment = await toggleLessonProgress(
        request,
        courseId,
        lessonId,
        completed,
      );
      setEnrollmentState((previous) => ({ ...previous, enrollment }));
    } catch (requestError) {
      setEnrollmentState((previous) => ({
        ...previous,
        enrollment: previousEnrollment,
      }));
      setProgressError(requestError.message || t("courseDetail.progressFailed"));
    } finally {
      setUpdatingLessonId("");
    }
  }

  return (
    <div className="course-detail-page">
      <Navbar />
      <main className="course-detail-main">
        <Link className="course-back-link" to="/courses">
          <span aria-hidden="true">←</span> {t("courseDetail.back")}
        </Link>

        {currentResult.status === "loading" && (
          <p className="course-detail-message" role="status">{t("courseDetail.loading")}</p>
        )}

        {currentResult.status === "error" && (
          <div className="course-detail-message course-detail-error" role="alert">
            <h1>{t("courseDetail.loadError")}</h1>
            <p>{currentResult.message}</p>
            <Link className="course-detail-back-action" to="/courses">{t("nav.courses")}</Link>
          </div>
        )}

        {currentResult.status === "notFound" && (
          <div className="course-detail-message">
            <h1>{t("courseDetail.notFound")}</h1>
            <p>{t("courseDetail.notFoundText")}</p>
            <Link className="course-detail-back-action" to="/courses">
              {t("catalog.title")}
            </Link>
          </div>
        )}

        {currentResult.status === "ready" && (
          <>
            <section className="course-detail-hero">
              <img src={getCourseCoverImage(course)} alt="" />
              <div className="course-detail-hero-shade" />
              <div className="course-detail-hero-content">
                <div className="course-detail-badges">
                  <span className="course-detail-category">
                    {getLocalizedCourseCategory(course, t)}
                  </span>
                  {getCourseDifficulty(course, t) && (
                    <span className="course-detail-level">
                      {getCourseDifficulty(course, t)}
                    </span>
                  )}
                </div>
                <h1>{course.title}</h1>
                {courseFacts.length > 0 && (
                  <div className="course-detail-facts">
                    {courseFacts.map((fact) => <span key={fact}>{fact}</span>)}
                  </div>
                )}
              </div>
            </section>

            <div className="course-detail-layout">
              <article className="course-detail-content">
                <section className="course-detail-section">
                  <span className="course-detail-eyebrow">{t("courseDetail.about")}</span>
                  <h2>{t("courseDetail.learningStarts")}</h2>
                  <p className="course-detail-description">{course.description}</p>
                </section>

                <section className="course-detail-section">
                  <span className="course-detail-eyebrow">{t("courseDetail.instructor")}</span>
                  <div className="course-detail-instructor">
                    <span className="course-detail-instructor-avatar" aria-hidden="true">
                      {instructor ? instructor.trim().charAt(0).toLocaleUpperCase() : "—"}
                    </span>
                    <div>
                      <h2>{instructor || t("courseDetail.instructorMissing")}</h2>
                      <p>
                        {instructor
                          ? t("courseDetail.instructorLabel")
                          : t("courseDetail.instructorNotEntered")}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="course-detail-section">
                  <span className="course-detail-eyebrow">{t("courseDetail.outcomes")}</span>
                  <h2>{t("courseDetail.outcomesTitle")}</h2>
                  {objectives.length > 0 ? (
                    <ul className="course-detail-list">
                      {objectives.map((objective) => <li key={objective}>{objective}</li>)}
                    </ul>
                  ) : (
                    <p className="course-detail-unavailable">
                      {t("courseDetail.objectivesMissing")}
                    </p>
                  )}
                </section>

                <section className="course-detail-section course-curriculum">
                  <span className="course-detail-eyebrow">{t("courseDetail.curriculum")}</span>
                  <h2>{t("courseDetail.curriculumTitle")}</h2>
                  {modules.length > 0 ? (
                    <ol className="course-detail-list">
                      {modules.map((module, index) => (
                        <li key={`${module.title}-${index}`}>
                          <strong>{module.title}</strong>
                          {module.description && <p>{module.description}</p>}
                          {module.lessons.length > 0 && (
                            <ol>
                              {module.lessons.map((lesson, lessonIndex) => {
                                const title = typeof lesson === "string"
                                  ? lesson
                                  : lesson?.title;
                                if (!title) return null;
                                const lessonId = typeof lesson === "object" && lesson?._id
                                  ? String(lesson._id)
                                  : "";
                                const isCompleted = lessonId
                                  ? completedLessonIds.has(lessonId)
                                  : false;
                                return (
                                  <li key={`${title}-${lessonIndex}`}>
                                    {lessonId && currentEnrollment.enrolled ? (
                                      <Link to={`/courses/${courseId}/lessons/${lessonId}`}>{title}</Link>
                                    ) : (
                                      <span>{title}</span>
                                    )}
                                    {lesson?.description && <p>{lesson.description}</p>}
                                    {lesson?.durationMinutes && (
                                      <small>{lesson.durationMinutes} {t("course.duration.minutes")}</small>
                                    )}
                                    {isStudent && currentEnrollment.enrolled && lessonId && (
                                      <button
                                        className="course-lesson-progress-button"
                                        type="button"
                                        aria-pressed={isCompleted}
                                        disabled={Boolean(updatingLessonId)}
                                        onClick={() => handleLessonProgress(lessonId, !isCompleted)}
                                      >
                                        {updatingLessonId === lessonId
                                          ? t("settings.saving")
                                          : isCompleted
                                            ? t("courseDetail.undoComplete")
                                            : t("courseDetail.markComplete")}
                                      </button>
                                    )}
                                  </li>
                                );
                              })}
                            </ol>
                          )}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="course-detail-unavailable">
                      {t("courseDetail.curriculumMissing")}
                    </p>
                  )}
                  {progressError && (
                    <p className="course-enrollment-error" role="alert">{progressError}</p>
                  )}
                  {isStudent && currentEnrollment.enrolled && lessonCount > 0 && (
                    <p className="course-progress-summary">
                      {completedLessonCount} / {lessonCount} {t("courseDetail.completedLessons")}
                      {" · "}{currentEnrollment.enrollment?.progressPercent ?? 0}%
                    </p>
                  )}
                </section>
              </article>

              <aside className="course-enrollment-sidebar">
                <div className="course-enrollment-card">
                  <span className="course-detail-eyebrow">{t("courseDetail.nextStep")}</span>
                  <h2>{t("courseDetail.startCourse")}</h2>
                  <p className="course-enrollment-note">{t("courseDetail.enrollmentNote")}</p>

                  {isAuthLoading && (
                    <p className="course-enrollment-status" role="status">
                      {t("courseDetail.checkingAccount")}
                    </p>
                  )}

                  {!isAuthLoading && !user && (
                    <div className="course-enrollment-guest">
                      <p>{t("courseDetail.signInEnroll")}</p>
                      <Link
                        className="btn btn-primary course-enroll-btn"
                        to="/login"
                        state={{ from: location }}
                      >
                        {t("courseDetail.signInAndEnroll")}
                      </Link>
                    </div>
                  )}

                  {!isAuthLoading && user && !isStudent && (
                    <p className="course-enrollment-note">
                      {t("courseDetail.studentsOnly")}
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
                          {t("courseDetail.checkingEnrollment")}
                        </p>
                      ) : currentEnrollment.enrolled ? (
                        <div className="course-enrolled-state">
                          <span className="course-enrolled-badge">
                            {t("courseDetail.enrolled")}
                          </span>
                          <Link
                            className="btn btn-secondary course-enroll-btn"
                            to="/dashboard#courses"
                          >
                            {t("courseDetail.continueLearning")}
                          </Link>
                          {courseQuizzesError && (
                            <p className="course-enrollment-error" role="alert">{courseQuizzesError}</p>
                          )}
                          {courseQuizzes.length > 0 && (
                            <div className="course-level-quizzes">
                              <strong>{t("courseDetail.courseQuizzes")}</strong>
                              {courseQuizzes.map((quiz) => (
                                <Link
                                  key={quiz._id}
                                  to={`/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quiz._id)}`}
                                >
                                  {quiz.title}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : currentEnrollment.status === "error" ? (
                        <button
                          className="course-enrollment-retry"
                          type="button"
                          onClick={() => setEnrollmentRetry((count) => count + 1)}
                        >
                          {t("courseDetail.retry")}
                        </button>
                      ) : (
                        <div className="course-enroll-actions">
                          <Button
                            type="button"
                            className="course-enroll-btn"
                            onClick={handleEnroll}
                            disabled={isEnrolling}
                          >
                            {isEnrolling ? t("courseDetail.enrolling") : t("courseDetail.enroll")}
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
