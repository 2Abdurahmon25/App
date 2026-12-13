import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardSidebar from "../../components/DashboardSidebar.jsx";
import useAuth from "../../context/useAuth.js";
import usePreferences from "../../context/usePreferences.js";
import { getTeacherDashboard } from "../../api/teacher.js";
import { formatCourseDate, getCourseCoverImage } from "../../utils/course.js";
import "./Teacher.css";

export default function TeacherDashboard() {
  const { user, request } = useAuth();
  const { language, t } = usePreferences();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    getTeacherDashboard(request)
      .then((result) => {
        if (active) {
          setData(result);
          setStatus("ready");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || t("teacher.loadFailed"));
          setStatus("error");
        }
      });
    return () => {
      active = false;
    };
  }, [request, retry, t]);

  const stats = data?.stats;
  const courses = data?.coursePerformance || [];
  const activity = data?.recentActivity || [];

  return (
    <div className="teacher-page">
      <DashboardSidebar activeItem="overview" />
      <main className="teacher-main">
        <div className="teacher-content">
          <header className="teacher-heading">
            <div>
              <span className="teacher-eyebrow">{user?.role === "admin" ? t("teacher.adminWorkspace") : t("teacher.workspace")}</span>
              <h1>{t("teacher.goodDay")}, {user?.name?.split(" ")[0] || t("teacher.greetingFallback")}</h1>
              <p>{t("teacher.description")}</p>
            </div>
            <Link className="teacher-create-button" to="/manage/courses?create=1">
              {t("teacher.newCourse")}
            </Link>
          </header>

          {status === "loading" && <p className="teacher-state" role="status">{t("teacher.loading")}</p>}
          {status === "error" && (
            <div className="teacher-state teacher-state-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => setRetry((count) => count + 1)}>{t("shared.retry")}</button>
            </div>
          )}

          {status === "ready" && (
            <>
              <section className="teacher-stat-grid" aria-label={t("teacher.stats")}>
                {[
                  [t("teacher.totalCourses"), stats.totalCourses],
                  [t("teacher.published"), stats.publishedCourses],
                  [t("teacher.drafts"), stats.draftCourses],
                  [t("teacher.students"), stats.totalEnrolledStudents],
                  [t("teacher.averageProgress"), `${stats.averageProgress}%`],
                  [t("teacher.completedCourses"), stats.completedEnrollments],
                ].map(([label, value]) => (
                  <article className="teacher-stat-card" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </article>
                ))}
              </section>

              <section className="teacher-section">
                <div className="teacher-section-heading">
                  <div>
                    <span className="teacher-eyebrow">{t("teacher.performance")}</span>
                    <h2>{t("teacher.yourCourses")}</h2>
                  </div>
                  <Link to="/manage/courses">{t("teacher.manageAll")}</Link>
                </div>

                {courses.length === 0 ? (
                  <div className="teacher-empty">
                    <h3>{t("teacher.noCoursesYet")}</h3>
                    <p>{t("teacher.createFirstCourse")}</p>
                    <Link className="teacher-create-button" to="/manage/courses?create=1">{t("shared.createCourse")}</Link>
                  </div>
                ) : (
                  <div className="teacher-course-table">
                    {courses.map((course) => (
                      <article className="teacher-course-row" key={course.id}>
                        <img src={getCourseCoverImage(course)} alt="" />
                        <div className="teacher-course-name">
                          <strong>{course.title}</strong>
                          <span>{course.category}</span>
                        </div>
                        <span className={`teacher-status is-${course.status}`}>
                          {course.status === "draft" ? t("teacher.draft") : t("teacher.published")}
                        </span>
                        <div className="teacher-course-metric">
                          <span>{t("teacher.students")}</span>
                          <strong>{course.enrolledStudents}</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>{t("teacher.progress")}</span>
                          <strong>{course.averageProgress}%</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>{t("teacher.lessons")}</span>
                          <strong>{course.lessonCount}</strong>
                        </div>
                        <div className="teacher-course-actions">
                          <Link to={`/courses/${course.id}`}>{t("teacher.view")}</Link>
                          <Link to="/manage/courses">{t("teacher.manage")}</Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="teacher-section">
                <div className="teacher-section-heading">
                  <div>
                    <span className="teacher-eyebrow">{t("teacher.recentActivity")}</span>
                    <h2>{t("teacher.activity")}</h2>
                  </div>
                </div>
                {activity.length === 0 ? (
                  <p className="teacher-empty-inline">{t("teacher.noActivity")}</p>
                ) : (
                  <div className="teacher-activity-list">
                    {activity.map((item, index) => (
                      <article className="teacher-activity-row" key={`${item.type}-${item.date}-${index}`}>
                        <span className="teacher-activity-icon" aria-hidden="true">
                          {item.type === "completion" ? "✓" : item.type === "lesson" ? "◫" : "+"}
                        </span>
                        <div>
                          <strong>{item.studentName}</strong>
                          <p>
                            {item.type === "completion"
                              ? t("teacher.courseCompleted")
                              : item.type === "lesson"
                                ? item.action === "reopened"
                                  ? t("teacher.lessonReopened")
                                  : t("teacher.lessonCompleted")
                                : t("teacher.enrollmentActivity")}: {item.courseTitle}
                          </p>
                        </div>
                        <time>{formatCourseDate(item.date, language, { year: "numeric", month: "short", day: "numeric" }) || t("shared.notProvided")}</time>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
