import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import CourseCard from "../components/CourseCard.jsx";
import AvatarBadge from "../components/AvatarBadge.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import { getCourses } from "../api/courses.js";
import { getStudentDashboard, unenrollCourse } from "../api/enrollments.js";
import { getLeaderboard, getRewardsSummary } from "../api/rewards.js";
import {
  getCourseCoverImage,
  formatCourseDate,
  getLocalizedCourseCategory,
  getLocalizedCourseText,
} from "../utils/course.js";
import "./Dashboard.css";

function EmptyState({ children }) {
  return <p className="dashboard-empty-state">{children}</p>;
}

export default function Dashboard() {
  const { user, request } = useAuth();
  const { language, t } = usePreferences();
  const [enrollmentsState, setEnrollmentsState] = useState({
    status: user?.role === "student" ? "loading" : "idle",
    items: [],
    stats: null,
    weeklyActivity: [],
    recentActivity: [],
    availableQuizzes: [],
    recentQuizResults: [],
    recentAnnouncements: [],
    bookmarkedLessons: [],
    courseResources: [],
    error: "",
  });
  const [coursesState, setCoursesState] = useState({
    status: "loading",
    items: [],
    error: "",
  });
  const [enrollmentRetry, setEnrollmentRetry] = useState(0);
  const [courseRetry, setCourseRetry] = useState(0);
  const [selectedCertificate, setSelectedCertificate] = useState(null);
  const [copiedCertLink, setCopiedCertLink] = useState(false);
  const [showAllEnrollments, setShowAllEnrollments] = useState(false);
  const [unenrollingCourseId, setUnenrollingCourseId] = useState("");
  const [unenrollError, setUnenrollError] = useState("");
  const [rewardsState, setRewardsState] = useState({ summary: null, rank: null });
  const isStudent = user?.role === "student";
  const enrollments = useMemo(
    () => isStudent ? enrollmentsState.items : [],
    [isStudent, enrollmentsState.items],
  );

  useEffect(() => {
    if (!isStudent) {
      return undefined;
    }

    let active = true;
    getStudentDashboard(request)
      .then((data) => {
        if (active) {
          if (!Array.isArray(data?.enrollments) || !data?.stats) {
            throw new Error(t("dashboard.invalidResponse"));
          }
          setEnrollmentsState({
            status: "ready",
            items: data.enrollments,
            stats: data.stats,
            weeklyActivity: Array.isArray(data.weeklyActivity) ? data.weeklyActivity : [],
            recentActivity: Array.isArray(data.recentActivity) ? data.recentActivity : [],
            availableQuizzes: Array.isArray(data.availableQuizzes) ? data.availableQuizzes : [],
            recentQuizResults: Array.isArray(data.recentQuizResults) ? data.recentQuizResults : [],
            recentAnnouncements: Array.isArray(data.recentAnnouncements) ? data.recentAnnouncements : [],
            bookmarkedLessons: Array.isArray(data.bookmarkedLessons) ? data.bookmarkedLessons : [],
            courseResources: Array.isArray(data.courseResources) ? data.courseResources : [],
            error: "",
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setEnrollmentsState({
            status: "error",
            items: [],
            stats: null,
            weeklyActivity: [],
            recentActivity: [],
            availableQuizzes: [],
            recentQuizResults: [],
            recentAnnouncements: [],
            bookmarkedLessons: [],
            courseResources: [],
            error: requestError.message || t("dashboard.loadFailed"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [isStudent, request, enrollmentRetry, t]);

  useEffect(() => {
    if (!isStudent) return undefined;
    let active = true;
    (async () => {
      const [summaryResult, leaderboardResult] = await Promise.allSettled([
        getRewardsSummary(request),
        getLeaderboard(request, { region: "", page: 1, limit: 1 }),
      ]);
      if (!active) return;
      setRewardsState({
        summary: summaryResult.status === "fulfilled" ? summaryResult.value : null,
        rank: leaderboardResult.status === "fulfilled"
          ? leaderboardResult.value?.currentUserRank ?? null
          : null,
      });
    })();
    return () => { active = false; };
  }, [isStudent, request]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    getCourses(controller.signal)
      .then((items) => {
        if (active) {
          setCoursesState({ status: "ready", items, error: "" });
        }
      })
      .catch((requestError) => {
        if (active && requestError?.name !== "AbortError") {
          setCoursesState({
            status: "error",
            items: [],
            error: requestError.message || t("dashboard.loadFailed"),
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [courseRetry, t]);

  const enrolledCourseIds = useMemo(
    () => new Set(enrollments.map((entry) => String(entry.course?._id))),
    [enrollments],
  );
  const recommendations = useMemo(
    () => coursesState.items.filter(
      (course) => !enrolledCourseIds.has(String(course._id || course.id)),
    ).slice(0, 3),
    [coursesState.items, enrolledCourseIds],
  );
  const completedEnrollments = useMemo(
    () => enrollments.filter(
      (enrollment) => enrollment.progressPercent === 100 || enrollment.status === "completed",
    ),
    [enrollments],
  );
  const weeklyActivity = enrollmentsState.weeklyActivity;
  const highestDailyCount = Math.max(
    1,
    ...weeklyActivity.map((day) => day.lessonsCompleted),
  );
  const displayName = user?.name || t("dashboard.accountOwner");
  const enrollmentStatus = isStudent
    ? enrollmentsState.status === "idle" ? "loading" : enrollmentsState.status
    : "idle";

  function retryEnrollments() {
    setEnrollmentsState((current) => ({
      ...current,
      status: "loading",
      error: "",
    }));
    setEnrollmentRetry((count) => count + 1);
  }

  function retryCourses() {
    setCoursesState((current) => ({ ...current, status: "loading", error: "" }));
    setCourseRetry((count) => count + 1);
  }

  async function handleUnenroll(courseId) {
    if (unenrollingCourseId) return;
    setUnenrollingCourseId(String(courseId));
    setUnenrollError("");
    try {
      await unenrollCourse(request, courseId);
      setEnrollmentsState((current) => ({
        ...current,
        status: "loading",
      }));
      setEnrollmentRetry((count) => count + 1);
    } catch (requestError) {
      setUnenrollError(requestError.message || t("dashboard.unenrollFailed"));
    } finally {
      setUnenrollingCourseId("");
    }
  }

  return (
    <div className="dashboard-page">
      <DashboardSidebar />

      <main className="dashboard-main">
        <div className="dashboard-content">
          <section className="dashboard-welcome" id="overview">
            <div>
              <span className="dashboard-eyebrow">{t("dashboard.overview")}</span>
              <h1>{t("dashboard.greeting")} {displayName.split(" ")[0]}.</h1>
              <p>{t("dashboard.welcomeText")}</p>
            </div>
            <Link className="dashboard-explore-button" to="/courses">
              {t("dashboard.browseCourses")} <span aria-hidden="true">→</span>
            </Link>
          </section>

          <section className="dashboard-stat-grid" aria-label={t("dashboard.learningStats")}>
            <article className="dashboard-stat-card">
              <span>{t("dashboard.enrolledCourses")}</span>
              <strong>
                {enrollmentStatus === "ready" ? enrollmentsState.stats.totalEnrolled : "—"}
              </strong>
              <small>{t("dashboard.totalEnrollments")}</small>
            </article>
            <article className="dashboard-stat-card">
              <span>{t("dashboard.completedCourses")}</span>
              <strong>{enrollmentStatus === "ready" ? enrollmentsState.stats.completedCount : "—"}</strong>
              <small>{t("dashboard.completedLessonsBasis")}</small>
            </article>
            <article className="dashboard-stat-card">
              <span>{t("dashboard.overallProgress")}</span>
              <strong>
                {enrollmentStatus === "ready" && enrollmentsState.stats.overallProgress != null
                  ? `${enrollmentsState.stats.overallProgress}%`
                  : "—"}
              </strong>
              <small>
                {enrollmentStatus === "ready"
                  ? enrollmentsState.stats.totalLessons > 0
                    ? `${enrollmentsState.stats.totalCompletedLessons} / ${enrollmentsState.stats.totalLessons} ${t("dashboard.lessons")}`
                    : t("dashboard.noLessons")
                  : t("dashboard.loadingData")}
              </small>
            </article>
          </section>

          {isStudent && (
            <>
            <section className="dashboard-rewards-strip" aria-label={t("rewards.diamonds")}>
              <AvatarBadge user={user} size="md" />
              <div className="dashboard-rewards-metric">
                <span>{t("rewards.spendable")}</span>
                <strong>◆ {rewardsState.summary?.sparksBalance ?? "—"}</strong>
              </div>
              <div className="dashboard-rewards-metric">
                <span>{t("rewards.lifetimeEarned")}</span>
                <strong>{rewardsState.summary?.sparksEarnedTotal ?? "—"}</strong>
              </div>
              <div className="dashboard-rewards-metric">
                <span>{t("dashboard.streakLabel")}</span>
                <strong>
                  ♥ {rewardsState.summary?.streakCurrent ?? user?.streakCurrent ?? 0}
                  <small> · {rewardsState.summary?.streakFreezes ?? 0}/2 {t("dashboard.freezesLabel")}</small>
                </strong>
              </div>
              <div className="dashboard-rewards-metric">
                <span>{t("learning.hintTokens", { count: rewardsState.summary?.hintTokens ?? 0 })}</span>
                <strong>💡 {rewardsState.summary?.hintTokens ?? "—"}</strong>
              </div>
              <div className="dashboard-rewards-metric">
                <span>{t("rewards.currentRank")}</span>
                <strong>{rewardsState.rank != null ? `#${rewardsState.rank}` : "—"}</strong>
              </div>
              <div className="dashboard-rewards-metric">
                <span>{t("dashboard.completedCourses")}</span>
                <strong>
                  {enrollmentStatus === "ready" ? enrollmentsState.stats.completedCount : "—"}
                </strong>
              </div>
              <div className="dashboard-goal-ring" role="img" aria-label={t("dashboard.goalRingLabel")}>
                {(() => {
                  const goal = rewardsState.summary?.dailyGoalLessons ?? user?.dailyGoalLessons ?? 1;
                  const todayCount = weeklyActivity[weeklyActivity.length - 1]?.lessonsCompleted ?? 0;
                  const progress = Math.min(1, todayCount / Math.max(1, goal));
                  const circumference = 2 * Math.PI * 26;
                  return (
                    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                      <circle cx="32" cy="32" r="26" fill="none" strokeWidth="6" className="goal-ring-track" />
                      <circle
                        cx="32"
                        cy="32"
                        r="26"
                        fill="none"
                        strokeWidth="6"
                        strokeLinecap="round"
                        className="goal-ring-fill"
                        strokeDasharray={circumference}
                        strokeDashoffset={circumference * (1 - progress)}
                        transform="rotate(-90 32 32)"
                      />
                      <text x="32" y="36" textAnchor="middle" className="goal-ring-text">
                        {todayCount}/{goal}
                      </text>
                    </svg>
                  );
                })()}
                <span>{t("dashboard.goalRingLabel")}</span>
              </div>
              <div className="dashboard-rewards-links">
                <Link to="/rewards">{t("rewards.shopLink")} →</Link>
                <Link to="/leaderboard">{t("rewards.leaderboardLink")} →</Link>
                <Link to="/how-sparks-work">{t("nav.howSparks")} →</Link>
              </div>
            </section>

            <section className="dashboard-badges-shelf" aria-labelledby="dashboard-badges-title">
              <h2 id="dashboard-badges-title">{t("dashboard.badgesTitle")}</h2>
              {(rewardsState.summary?.unlockedBadges || []).length > 0 ? (
                <ul className="dashboard-badges-list">
                  {(rewardsState.summary.unlockedBadges || []).map((badge) => {
                    const key = typeof badge === "string" ? badge : badge?.key;
                    if (!key) return null;
                    return (
                      <li key={key} className="dashboard-badge-chip">
                        <span aria-hidden="true">◆</span> {t(`badges.${key}`)}
                        {badge?.unlockedAt && (
                          <small>
                            {formatCourseDate(badge.unlockedAt, language, { day: "numeric", month: "short", year: "numeric" })}
                          </small>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="dashboard-badges-empty">{t("dashboard.noBadges")}</p>
              )}
            </section>
            </>
          )}

          {enrollmentStatus === "error" && (
            <div className="dashboard-alert" role="alert">
              <span>{enrollmentsState.error}</span>
              <button type="button" onClick={retryEnrollments}>
                {t("dashboard.retry")}
              </button>
            </div>
          )}

          <div className="dashboard-primary-grid">
            <section className="dashboard-panel dashboard-continue-panel" id="courses">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">{t("dashboard.yourJourney")}</span>
                  <h2>{t("dashboard.continueLearning")}</h2>
                </div>
                <Link to="/courses">{t("dashboard.courseLibrary")} <span aria-hidden="true">→</span></Link>
              </div>
              {unenrollError && <p className="dashboard-alert" role="alert">{unenrollError}</p>}

              {enrollmentStatus === "loading" && (
                <p className="dashboard-panel-state" role="status">{t("dashboard.loadingCourses")}</p>
              )}
              {enrollmentStatus === "ready" && enrollments.length === 0 && (
                <div className="dashboard-panel-state dashboard-empty-action">
                  <p>{t("dashboard.notEnrolled")}</p>
                  <Link className="dashboard-inline-button" to="/courses">{t("dashboard.browseCourses")}</Link>
                </div>
              )}
              {enrollmentStatus === "ready" && enrollments.length > 0 && (
                <div className="dashboard-enrolled-list">
                  {enrollments.slice(0, showAllEnrollments ? undefined : 4).map((enrollment) => {
                    const course = enrollment.course;
                    if (!course) return null;
                    const courseId = course._id || course.id;
                    const enrolledAt = enrollment.enrolledAt
                      ? formatCourseDate(enrollment.enrolledAt, language, { day: "numeric", month: "long" })
                      : "";

                    return (
                      <article className="dashboard-enrolled-course" key={enrollment._id || courseId}>
                        <Link
                          className="dashboard-enrolled-image"
                          to={`/courses/${encodeURIComponent(courseId)}`}
                          aria-label={`${getLocalizedCourseText(course, "title", language)} — ${t("dashboard.open")}`}
                        >
                          <img src={getCourseCoverImage(course)} alt="" loading="lazy" />
                        </Link>
                        <div className="dashboard-enrolled-copy">
                          <span>{getLocalizedCourseCategory(course, t)}</span>
                          <h3>{getLocalizedCourseText(course, "title", language)}</h3>
                          <p>{enrolledAt
                            ? `${t("dashboard.enrolledOn")} ${enrolledAt}`
                            : t("dashboard.activeEnrollment")}</p>
                        </div>
                        <div className="dashboard-enrolled-progress">
                          <span>
                            {enrollment.totalLessons > 0
                              ? `${enrollment.completedLessonsCount} / ${enrollment.totalLessons} ${t("dashboard.lessons")} · ${enrollment.progressPercent}%`
                              : t("dashboard.noCourseLessons")}
                          </span>
                          <div
                            role="progressbar"
                            aria-label={`${getLocalizedCourseText(course, "title", language)} ${t("dashboard.progress")}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={enrollment.progressPercent}
                          >
                            <span style={{ width: `${enrollment.progressPercent}%` }} />
                          </div>
                        </div>
                        <div className="dashboard-course-actions">
                          <Link
                            className="dashboard-course-open"
                            to={`/courses/${encodeURIComponent(courseId)}`}
                          >
                            {t("dashboard.open")} <span aria-hidden="true">↗</span>
                          </Link>
                          <button
                            className="dashboard-unenroll-button"
                            type="button"
                            disabled={Boolean(unenrollingCourseId)}
                            onClick={() => {
                              if (window.confirm(t("dashboard.unenrollConfirm"))) {
                                handleUnenroll(courseId);
                              }
                            }}
                          >
                            {unenrollingCourseId === String(courseId)
                              ? t("dashboard.unenrolling")
                              : t("dashboard.unenroll")}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
              {enrollmentStatus === "ready" && enrollments.length > 4 && (
                <button
                  type="button"
                  className="dashboard-show-all"
                  aria-expanded={showAllEnrollments}
                  onClick={() => setShowAllEnrollments((current) => !current)}
                >
                  {showAllEnrollments ? t("dashboard.showFewer") : t("dashboard.showAllCourses")}
                </button>
              )}
            </section>

            <section className="dashboard-panel dashboard-activity-panel">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">{t("dashboard.last7Days")}</span>
                  <h2>{t("dashboard.activity")}</h2>
                </div>
                <span className="dashboard-chart-legend">
                <i aria-hidden="true" /> {t("dashboard.completedLessonChart")}
                </span>
              </div>
              {enrollmentStatus === "loading" ? (
                <p className="dashboard-panel-state" role="status">{t("dashboard.activityLoading")}</p>
              ) : enrollmentStatus === "error" ? (
                <p className="dashboard-panel-state">{t("dashboard.activityFailed")}</p>
              ) : (
                <>
                  <div className="dashboard-chart" role="img" aria-label={t("dashboard.chartAlt")}>
                    {weeklyActivity.map((day) => (
                      <div className="dashboard-chart-column" key={day.dateKey}>
                        <span className="dashboard-chart-count">{day.lessonsCompleted || ""}</span>
                        <div className="dashboard-chart-track">
                          <span
                            className={day.lessonsCompleted ? "has-activity" : ""}
                            style={{ height: `${day.lessonsCompleted ? Math.max(12, (day.lessonsCompleted / highestDailyCount) * 100) : 0}%` }}
                          />
                        </div>
                        <span className="dashboard-chart-day">
                          {formatCourseDate(day.dateKey, language, {
                            weekday: "short",
                            timeZone: "UTC",
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="dashboard-chart-note">
                    {t("dashboard.chartNote")}
                  </p>
                  {enrollmentsState.recentActivity.length > 0 ? (
                    <ul className="dashboard-recent-activity">
                      {enrollmentsState.recentActivity.slice(0, 5).map((activity, index) => (
                        <li key={`${activity.lessonId}-${activity.completedAt}-${index}`}>
                          <span>
                            {activity.action === "reopened"
                              ? t("dashboard.reopenedLesson")
                              : t("dashboard.completedLesson")}
                          </span>
                          <strong>{activity.courseTitle}</strong>
                          <time>{formatCourseDate(activity.completedAt, language, { day: "numeric", month: "short" })}</time>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="dashboard-chart-note">{t("dashboard.noActivity")}</p>
                  )}
                </>
              )}
            </section>
          </div>

          <div className="dashboard-secondary-grid">
            <section className="dashboard-panel" id="quizzes">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">{t("dashboard.testKnowledge")}</span>
                  <h2>{t("dashboard.availableQuizzes")}</h2>
                </div>
                <span className="dashboard-coming-soon">QUIZ</span>
              </div>
              {enrollmentStatus === "loading" ? (
                <p className="dashboard-panel-state" role="status">{t("dashboard.quizLoading")}</p>
              ) : enrollmentsState.availableQuizzes.length === 0 ? (
                <EmptyState>{t("dashboard.noQuizzes")}</EmptyState>
              ) : (
                <div className="dashboard-learning-list">
                  {enrollmentsState.availableQuizzes.slice(0, 5).map((quiz) => (
                    <Link
                      key={quiz._id}
                      to={quiz.lesson
                        ? `/courses/${encodeURIComponent(quiz.course?._id || quiz.course)}/lessons/${encodeURIComponent(quiz.lesson)}/quizzes/${encodeURIComponent(quiz._id)}`
                        : `/courses/${encodeURIComponent(quiz.course?._id || quiz.course)}/quizzes/${encodeURIComponent(quiz._id)}`}
                      className="dashboard-learning-row"
                    >
                      <span>QUIZ</span>
                      <div><strong>{quiz.title}</strong>                      <small>{quiz.course?.title || t("dashboard.course")}</small></div>
                      <b>{quiz.passingScore}%</b>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="dashboard-panel" id="announcements">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">{t("dashboard.courseNews")}</span>
                  <h2>{t("dashboard.announcements")}</h2>
                </div>
                <span className="dashboard-coming-soon">{t("dashboard.latest")}</span>
              </div>
              {enrollmentStatus === "loading" ? (
                <p className="dashboard-panel-state" role="status">{t("dashboard.announcementsLoading")}</p>
              ) : enrollmentsState.recentAnnouncements.length === 0 ? (
                <EmptyState>{t("dashboard.noAnnouncements")}</EmptyState>
              ) : (
                <div className="dashboard-learning-list">
                  {enrollmentsState.recentAnnouncements.slice(0, 5).map((item) => (
                    <article key={item._id} className="dashboard-announcement-row">
                      {item.pinned && <span>{t("dashboard.pinned")}</span>}
                      <strong>{item.title}</strong>
                      <p>{item.message}</p>
                      <small>{item.course?.title || t("dashboard.course")} · {item.teacher?.name || t("dashboard.teacher")} · {formatCourseDate(item.createdAt, language, { day: "numeric", month: "short" })}</small>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="dashboard-secondary-grid">
            <section className="dashboard-panel" id="quiz-results">
              <div className="dashboard-section-heading"><div><span className="dashboard-section-kicker">{t("dashboard.latestResults")}</span><h2>{t("dashboard.quizResults")}</h2></div></div>
              {enrollmentsState.recentQuizResults.length === 0 ? <EmptyState>{t("dashboard.noQuizAttempts")}</EmptyState> : (
                <div className="dashboard-learning-list">
                  {enrollmentsState.recentQuizResults.slice(0, 5).map((attempt)=>(
                    <article key={attempt._id} className="dashboard-learning-row dashboard-result-row">
                      <span>{attempt.passed ? t("dashboard.passed") : t("dashboard.failed")}</span>
                      <div><strong>{attempt.quiz?.title || t("dashboard.quizzes")}</strong><small>{attempt.course?.title || t("dashboard.course")} · {formatCourseDate(attempt.submittedAt, language, { day: "numeric", month: "short" })}</small></div>
                      <b>{attempt.score}%</b>
                    </article>
                  ))}
                </div>
              )}
            </section>
            <section className="dashboard-panel" id="bookmarks">
              <div className="dashboard-section-heading"><div><span className="dashboard-section-kicker">{t("dashboard.saved")}</span><h2>{t("dashboard.savedLessons")}</h2></div></div>
              {enrollmentsState.bookmarkedLessons.length === 0 ? <EmptyState>{t("dashboard.noBookmarks")}</EmptyState> : (
                <div className="dashboard-learning-list">
                  {enrollmentsState.bookmarkedLessons.slice(0, 5).map((bookmark)=>(
                    <Link key={bookmark._id} className="dashboard-learning-row" to={`/courses/${encodeURIComponent(bookmark.course?._id||bookmark.course)}/lessons/${encodeURIComponent(bookmark.lesson)}`}>
                      <span>{t("dashboard.saved")}</span><div><strong>{bookmark.lessonTitle || t("dashboard.lesson")}</strong><small>{bookmark.course?.title || t("dashboard.course")}</small></div><b>{t("dashboard.open")}</b>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="dashboard-recommendations" id="recommendations">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-section-kicker">{t("dashboard.newOpportunities")}</span>
                <h2>{t("dashboard.recommendedCourses")}</h2>
              </div>
              <Link to="/courses">{t("dashboard.viewAll")} <span aria-hidden="true">→</span></Link>
            </div>

            {coursesState.status === "loading" && (
              <p className="dashboard-panel-state" role="status">{t("dashboard.recommendationsLoading")}</p>
            )}
            {coursesState.status === "error" && (
              <div className="dashboard-alert" role="alert">
                <span>{coursesState.error}</span>
                <button type="button" onClick={retryCourses}>
                  {t("dashboard.retry")}
                </button>
              </div>
            )}
            {coursesState.status === "ready" && recommendations.length === 0 && (
              <EmptyState>
                {coursesState.items.length
                  ? t("dashboard.alreadyEnrolledAll")
                  : t("dashboard.noRecommendations")}
              </EmptyState>
            )}
            {coursesState.status === "ready" && recommendations.length > 0 && (
              <div className="dashboard-recommendation-grid">
                {recommendations.map((course) => (
                  <CourseCard key={course._id || course.id} course={course} />
                ))}
              </div>
            )}
          </section>

          <section className="dashboard-panel dashboard-certificates-panel" id="certificates">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-section-kicker">{t("dashboard.achievements")}</span>
                <h2>{t("dashboard.certificates")}</h2>
              </div>
            </div>
            {enrollmentStatus === "loading" ? (
              <p className="dashboard-panel-state" role="status">{t("dashboard.certificatesLoading")}</p>
            ) : enrollmentStatus === "error" ? (
              <p className="dashboard-panel-state">{t("dashboard.certificatesFailed")}</p>
            ) : completedEnrollments.length === 0 ? (
              <EmptyState>{t("dashboard.certificateEmpty")}</EmptyState>
            ) : (
              <div className="dashboard-certificate-grid">
                {completedEnrollments.map((enrollment) => (
                  <article
                    className="dashboard-certificate-card"
                    key={enrollment._id || enrollment.course?._id}
                  >
                    <span className="dashboard-certificate-icon" aria-hidden="true">◇</span>
                    <div>
                      <span className="dashboard-certificate-label">{t("dashboard.completedCourse")}</span>
                      <h3>{enrollment.course?.title || t("dashboard.course")}</h3>
                      <p>{formatCourseDate(enrollment.completedAt, language, { year: "numeric", month: "long", day: "numeric" }) || t("dashboard.dateUnavailable")}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCertificate(enrollment)}
                    >
                      {t("dashboard.viewCertificate")}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="dashboard-panel" id="resources">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-section-kicker">{t("dashboard.courseMaterials")}</span>
                <h2>{t("dashboard.resources")}</h2>
              </div>
            </div>
            {enrollmentStatus === "loading" ? (
              <p className="dashboard-panel-state" role="status">{t("dashboard.resourcesLoading")}</p>
            ) : enrollmentsState.courseResources.length ? (
              <div className="dashboard-learning-list">
                {enrollmentsState.courseResources.slice(0, 8).map((resource, index) => (
                  <a
                    className="dashboard-learning-row"
                    key={`${resource.lessonId}-${resource.url}-${index}`}
                    href={resource.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span>{resource.type || t("dashboard.resource")}</span>
                    <div>
                      <strong>{resource.name || resource.lessonTitle}</strong>
                      <small>{resource.courseTitle} · {resource.lessonTitle}</small>
                    </div>
                    <b aria-hidden="true">↗</b>
                  </a>
                ))}
              </div>
            ) : (
              <EmptyState>{t("dashboard.noResources")}</EmptyState>
            )}
          </section>

          <section className="dashboard-panel" id="help">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-section-kicker">{t("dashboard.help")}</span>
                <h2>{t("dashboard.faqTitle")}</h2>
              </div>
            </div>
            <div className="dashboard-faq">
              {["enroll", "progress", "quiz", "certificate"].map((item) => (
                <details key={item}>
                  <summary>{t(`dashboard.faq.${item}.question`)}</summary>
                  <p>{t(`dashboard.faq.${item}.answer`)}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>
      {selectedCertificate && (
        <div
          className="dashboard-certificate-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedCertificate(null);
          }}
        >
          <section
            className="dashboard-certificate-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="certificate-title"
          >
            <div className="dashboard-certificate-actions">
              <button type="button" onClick={() => setSelectedCertificate(null)}>{t("dashboard.close")}</button>
              {selectedCertificate.certificate?.code && (
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/verify/${selectedCertificate.certificate.code}`;
                    navigator.clipboard?.writeText(url).catch(() => {});
                    setCopiedCertLink(true);
                    setTimeout(() => setCopiedCertLink(false), 2000);
                  }}
                >
                  {copiedCertLink ? t("dashboard.copiedVerificationLink") : t("dashboard.copyVerificationLink")}
                </button>
              )}
              <button type="button" onClick={() => window.print()}>{t("dashboard.printCertificate")}</button>
            </div>
            <article className={`dashboard-certificate cert-theme-${user?.equippedCertificateTheme || rewardsState.summary?.equippedCertificateTheme || "classic"}`}>
              <span className="dashboard-certificate-brand">Academia<span>.</span></span>
              <p className="dashboard-certificate-kicker">{t("dashboard.certificateTitle")}</p>
              <h2 id="certificate-title">{t("dashboard.certificateCompleted")}</h2>
              <p className="dashboard-certificate-caption">{t("dashboard.certificatePresented")}</p>
              <p className="dashboard-certificate-student">{user?.name || t("dashboard.accountOwner")}</p>
              <p className="dashboard-certificate-caption">{t("dashboard.certificateFor")}</p>
              <p className="dashboard-certificate-course">
                {selectedCertificate.course?.title || t("dashboard.course")}
              </p>
              <div className="dashboard-certificate-details">
                <span>
                  <small>{t("dashboard.instructor")}</small>
                  <strong>{selectedCertificate.course?.teacher?.name || t("dashboard.notSpecified")}</strong>
                </span>
                <span>
                  <small>{t("dashboard.completedDate")}</small>
                  <strong>{formatCourseDate(selectedCertificate.completedAt, language, { year: "numeric", month: "long", day: "numeric" }) || t("dashboard.dateUnavailable")}</strong>
                </span>
                {selectedCertificate.certificate?.code && (
                  <span>
                    <small>{t("dashboard.verificationCode")}</small>
                    <strong><code>{selectedCertificate.certificate.code}</code></strong>
                  </span>
                )}
              </div>
            </article>
          </section>
        </div>
      )}
    </div>
  );
}
