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
  unenrollCourse,
} from "../api/enrollments.js";
import {
  deleteMyCourseReview,
  getCourseReviews,
  saveCourseReview,
} from "../api/learning.js";
import { formatCourseDate } from "../utils/course.js";
import {
  getCourseCoverImage,
  getCourseDifficulty,
  getCourseDuration,
  getCourseLessonCount,
  getLocalizedCourseCategory,
  getLocalizedCourseText,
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
  const { user, isLoading: isAuthLoading, request } = useAuth();
  const { language, t } = usePreferences();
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
  const [reviews, setReviews] = useState([]);
  const [reviewsStatus, setReviewsStatus] = useState("idle");
  const [reviewError, setReviewError] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [isUnenrolling, setIsUnenrolling] = useState(false);

  const currentResult = result.courseId === courseId
    ? result
    : { status: "loading" };

  useEffect(() => {
    const controller = new AbortController();

    async function loadCourse() {
      try {
        const course = await getCourse(courseId, request, controller.signal);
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
  }, [courseId, request, t]);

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
  const currentUserId = String(user?._id || user?.id || "");
  useEffect(() => {
    if (currentResult.status !== "ready" || course?.status !== "published") {
      setReviews([]);
      setReviewsStatus("idle");
      setReviewError("");
      return undefined;
    }

    let active = true;
    setReviewsStatus("loading");
    getCourseReviews(request, courseId)
      .then((data) => {
        if (active) {
          const nextReviews = Array.isArray(data.reviews) ? data.reviews : [];
          const existingReview = nextReviews.find(
            (review) => String(review.student?._id || review.student) === currentUserId,
          );
          setReviews(nextReviews);
          if (existingReview) {
            setReviewRating(existingReview.rating);
            setReviewComment(existingReview.comment || "");
          }
          setReviewsStatus("ready");
          setReviewError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setReviewsStatus("error");
          setReviewError(requestError.message || t("courseDetail.reviewsLoadFailed"));
        }
      });
    return () => {
      active = false;
    };
  }, [course?.status, courseId, currentResult.status, currentUserId, request, t]);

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
          setCourseQuizzes(data.quizzes || []);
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
  const flattenedLessons = modules
    .flatMap((module) => module.lessons || [])
    .filter((lesson) => (typeof lesson === "string" ? lesson.trim() : lesson?.title));
  const previewLessons = flattenedLessons.slice(0, 3);
  const remainingLessonCount = Math.max(0, flattenedLessons.length - previewLessons.length);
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
  const studentCount = course?.studentCount ?? course?.enrollmentCount;
  const rating = course?.rating ?? course?.averageRating;
  const courseFacts = course
    ? [
        lessonCount != null ? `${lessonCount} ${t("course.lessons")}` : "",
        getCourseDuration(course, t),
        getCourseDifficulty(course, t),
        studentCount != null ? `${studentCount} ${t("course.students")}` : "",
        rating != null
          ? `★ ${rating}${course.ratingCount ? ` (${course.ratingCount})` : ""}`
          : "",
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

  async function handleUnenroll() {
    if (isUnenrolling) return;
    setIsUnenrolling(true);
    try {
      await unenrollCourse(request, courseId);
      setEnrollmentState({
        courseId,
        status: "ready",
        enrolled: false,
        enrollment: null,
        error: "",
      });
      setCourseQuizzes([]);
    } catch (requestError) {
      setEnrollmentState((previous) => ({
        ...previous,
        error: requestError.message || t("courseDetail.unenrollFailed"),
      }));
    } finally {
      setIsUnenrolling(false);
    }
  }

  async function handleSaveReview(event) {
    event.preventDefault();
    if (isSavingReview) return;
    setIsSavingReview(true);
    setReviewError("");
    setReviewMessage("");
    try {
      const data = await saveCourseReview(request, courseId, {
        rating: Number(reviewRating),
        comment: reviewComment,
      });
      setReviews((previous) => {
        const nextReviews = [
          data.review,
          ...previous.filter((review) => String(review._id) !== String(data.review._id)),
        ];
        const averageRating = nextReviews.length
          ? Math.round(
              (nextReviews.reduce((sum, review) => sum + Number(review.rating || 0), 0)
                / nextReviews.length) * 10,
            ) / 10
          : null;
        setResult((current) => current.courseId === courseId
          ? {
              ...current,
              course: {
                ...current.course,
                rating: averageRating,
                averageRating,
                ratingCount: nextReviews.length,
              },
            }
          : current);
        return nextReviews;
      });
      setReviewComment(data.review.comment || "");
      setReviewRating(data.review.rating);
      setReviewMessage(t("courseDetail.reviewSaved"));
    } catch (requestError) {
      setReviewError(requestError.message || t("courseDetail.reviewSaveFailed"));
    } finally {
      setIsSavingReview(false);
    }
  }

  async function handleDeleteReview() {
    setReviewError("");
    setReviewMessage("");
    try {
      await deleteMyCourseReview(request, courseId);
      setReviews((previous) => {
        const nextReviews = previous.filter(
          (review) => String(review.student?._id || review.student) !== currentUserId,
        );
        const averageRating = nextReviews.length
          ? Math.round(
              (nextReviews.reduce((sum, review) => sum + Number(review.rating || 0), 0)
                / nextReviews.length) * 10,
            ) / 10
          : null;
        setResult((current) => current.courseId === courseId
          ? {
              ...current,
              course: {
                ...current.course,
                rating: averageRating,
                averageRating,
                ratingCount: nextReviews.length,
              },
            }
          : current);
        return nextReviews;
      });
      setReviewComment("");
      setReviewRating(5);
      setReviewMessage(t("courseDetail.reviewDeleted"));
    } catch (requestError) {
      setReviewError(requestError.message || t("courseDetail.reviewDeleteFailed"));
    }
  }

  const myReview = reviews.find(
    (review) => String(review.student?._id || review.student) === currentUserId,
  );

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
              <div className="course-detail-hero-content">
                <nav className="course-detail-breadcrumb" aria-label={t("courseDetail.breadcrumbLabel")}>
                  <Link to="/courses">{t("nav.courses")}</Link>
                  <span aria-hidden="true">/</span>
                  <span aria-current="page">
                    {getLocalizedCourseCategory(course, t)}
                  </span>
                </nav>
                <div className="course-detail-badges">
                  <span className="course-free-badge">{t("courseDetail.freeLabel")}</span>
                  {getCourseDifficulty(course, t) && (
                    <span className="course-detail-level">
                      {getCourseDifficulty(course, t)}
                    </span>
                  )}
                  <span className="course-sparks-chip">
                    <span aria-hidden="true">◆</span> {t("courseDetail.sparksPerTest")}
                  </span>
                </div>
                <h1>{getLocalizedCourseText(course, "title", language)}</h1>
                {courseFacts.length > 0 && (
                  <div className="course-detail-facts">
                    {courseFacts.map((fact) => <span key={fact}>{fact}</span>)}
                  </div>
                )}
              </div>
              <img
                className="course-detail-hero-image"
                src={getCourseCoverImage(course)}
                alt=""
              />
            </section>

            <div className="course-detail-layout">
              <article className="course-detail-content">
                <section className="course-detail-section">
                  <span className="course-detail-eyebrow">{t("courseDetail.about")}</span>
                  <h2>{t("courseDetail.learningStarts")}</h2>
                  <p className="course-detail-description">{getLocalizedCourseText(course, "description", language)}</p>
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

                <section className="course-detail-section course-reviews" aria-labelledby="course-reviews-title">
                  <span className="course-detail-eyebrow">{t("courseDetail.reviewsEyebrow")}</span>
                  <h2 id="course-reviews-title">{t("courseDetail.reviewsTitle")}</h2>
                  {reviewError && <p className="course-enrollment-error" role="alert">{reviewError}</p>}
                  {reviewMessage && <p className="course-review-success" role="status">{reviewMessage}</p>}
                  {reviewsStatus === "loading" && (
                    <p className="course-detail-unavailable" role="status">{t("courseDetail.reviewsLoading")}</p>
                  )}
                  {reviewsStatus === "error" && (
                    <p className="course-detail-unavailable">{reviewError}</p>
                  )}
                  {reviewsStatus === "ready" && reviews.length === 0 && (
                    <p className="course-detail-unavailable">{t("courseDetail.noReviews")}</p>
                  )}
                  {reviewsStatus === "ready" && reviews.length > 0 && (
                    <div className="course-review-list">
                      {reviews.map((review) => (
                        <article className="course-review-card" key={review._id}>
                          <div>
                            <strong>{review.student?.name || t("courseDetail.reviewer")}</strong>
                            <span aria-label={`${review.rating} / 5`}>
                              {"★".repeat(Math.max(0, Math.min(5, review.rating)))}
                              {"☆".repeat(Math.max(0, 5 - review.rating))}
                            </span>
                          </div>
                          <time>{formatCourseDate(review.updatedAt || review.createdAt, language, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}</time>
                          {review.comment && <p>{review.comment}</p>}
                        </article>
                      ))}
                    </div>
                  )}
                  {isStudent && currentEnrollment.enrolled && (
                    <form className="course-review-form" onSubmit={handleSaveReview}>
                      <h3>{myReview ? t("courseDetail.editReview") : t("courseDetail.addReview")}</h3>
                      <label>
                        {t("courseDetail.rating")}
                        <select
                          required
                          min="1"
                          max="5"
                          value={reviewRating}
                          onChange={(event) => setReviewRating(Number(event.target.value))}
                        >
                          {[5, 4, 3, 2, 1].map((rating) => (
                            <option key={rating} value={rating}>{rating} / 5</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t("courseDetail.reviewComment")}
                        <textarea
                          maxLength={1000}
                          rows={3}
                          value={reviewComment}
                          onChange={(event) => setReviewComment(event.target.value)}
                        />
                      </label>
                      <Button type="submit" disabled={isSavingReview}>
                        {isSavingReview ? t("settings.saving") : t("courseDetail.saveReview")}
                      </Button>
                      {myReview && (
                        <button className="course-review-delete" type="button" onClick={handleDeleteReview}>
                          {t("courseDetail.deleteReview")}
                        </button>
                      )}
                    </form>
                  )}
                </section>

                <section className="course-detail-section course-curriculum">
                  <span className="course-detail-eyebrow">{t("courseDetail.curriculum")}</span>
                  <h2>{t("courseDetail.curriculumTitle")}</h2>
                  {modules.length > 0 ? (
                    <ol className="course-detail-list">
                      {modules.map((module, index) => (
                        <li key={`${module.title}-${index}`}>
                          <strong>{getLocalizedCourseText(module, "title", language)}</strong>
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
                                    {lessonId && (
                                      currentEnrollment.enrolled
                                      || (course.status === "published"
                                        && lesson?.status === "published"
                                        && lesson?.isFreePreview === true)
                                    ) ? (
                                      <Link to={`/courses/${courseId}/lessons/${lessonId}`}>{title}</Link>
                                    ) : (
                                      <span>{title}</span>
                                    )}
                                    {lesson?.isFreePreview === true && lesson?.status === "published" && (
                                      <span className="course-preview-badge">{t("courseDetail.freePreview")}</span>
                                    )}
                                    {getLocalizedCourseText(lesson, "description", language) && (
                                      <p>{getLocalizedCourseText(lesson, "description", language)}</p>
                                    )}
                                    {lesson?.durationMinutes && (
                                      <small>{lesson.durationMinutes} {t("course.duration.minutes")}</small>
                                    )}
                                    {lessonId && courseQuizzes
                                      .filter((quiz) => quiz.status === "published"
                                        && String(quiz.lesson) === lessonId)
                                      .map((quiz) => (
                                        <Link
                                          key={quiz._id}
                                          className="course-lesson-quiz-link"
                                          to={`/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/quizzes/${encodeURIComponent(quiz._id)}`}
                                        >
                                          {quiz.title}
                                        </Link>
                                      ))}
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

                  {previewLessons.length > 0 && (
                    <div className="course-first-lessons">
                      <h3>{t("courseDetail.firstLessons")}</h3>
                      <ol>
                        {previewLessons.map((lesson, index) => {
                          const title = typeof lesson === "string" ? lesson : lesson?.title;
                          const lessonId = typeof lesson === "object" && lesson?._id
                            ? String(lesson._id)
                            : "";
                          const isFreePreview = course.status === "published"
                            && lesson?.status === "published"
                            && lesson?.isFreePreview === true;
                          const canOpen = Boolean(lessonId)
                            && (currentEnrollment.enrolled || isFreePreview);
                          return (
                            <li key={`${title}-${index}`}>
                              <span className="course-first-lesson-number" aria-hidden="true">
                                {index + 1}
                              </span>
                              {canOpen ? (
                                <Link to={`/courses/${courseId}/lessons/${lessonId}`}>{title}</Link>
                              ) : (
                                <span>{title}</span>
                              )}
                              {isFreePreview && (
                                <span className="course-preview-badge">
                                  {t("courseDetail.freePreview")}
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                      {remainingLessonCount > 0 && (
                        <p>{t("courseDetail.moreLessons", { count: remainingLessonCount })}</p>
                      )}
                    </div>
                  )}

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
                              {courseQuizzes.filter((quiz) => !quiz.lesson).map((quiz) => (
                                <Link
                                  key={quiz._id}
                                  to={`/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quiz._id)}`}
                                >
                                  {quiz.title}
                                </Link>
                              ))}
                            </div>
                          )}
                          <button
                            className="course-unenroll-button"
                            type="button"
                            disabled={isUnenrolling}
                            onClick={() => {
                              if (window.confirm(t("courseDetail.unenrollConfirm"))) {
                                handleUnenroll();
                              }
                            }}
                          >
                            {isUnenrolling ? t("courseDetail.unenrolling") : t("courseDetail.unenroll")}
                          </button>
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
                            {isEnrolling ? t("courseDetail.enrolling") : t("courseDetail.startLearning")}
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
