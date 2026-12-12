import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardSidebar from "../../components/DashboardSidebar.jsx";
import useAuth from "../../context/useAuth.js";
import { getTeacherDashboard } from "../../api/teacher.js";
import { getCourseCoverImage } from "../../utils/course.js";
import "./Teacher.css";

function formatDate(value) {
  if (!value) return "Ma’lumot yo‘q";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ma’lumot yo‘q";
  return date.toLocaleDateString("uz-UZ", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function TeacherDashboard() {
  const { user, request } = useAuth();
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
          setError(requestError.message || "O‘qituvchi ma’lumotlarini yuklab bo‘lmadi.");
          setStatus("error");
        }
      });
    return () => {
      active = false;
    };
  }, [request, retry]);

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
              <span className="teacher-eyebrow">{user?.role === "admin" ? "ADMIN WORKSPACE" : "TEACHER WORKSPACE"}</span>
              <h1>Xayrli kun, {user?.name?.split(" ")[0] || "O‘qituvchi"}</h1>
              <p>Kurslaringiz, talabalar va o‘quv natijalaringizni boshqaring.</p>
            </div>
            <Link className="teacher-create-button" to="/manage/courses?create=1">
              + Yangi kurs
            </Link>
          </header>

          {status === "loading" && <p className="teacher-state" role="status">Ma’lumotlar yuklanmoqda...</p>}
          {status === "error" && (
            <div className="teacher-state teacher-state-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => setRetry((count) => count + 1)}>Qayta urinish</button>
            </div>
          )}

          {status === "ready" && (
            <>
              <section className="teacher-stat-grid" aria-label="Kurs statistikasi">
                {[
                  ["Jami kurslar", stats.totalCourses],
                  ["Nashr qilingan", stats.publishedCourses],
                  ["Qoralamalar", stats.draftCourses],
                  ["Talabalar", stats.totalEnrolledStudents],
                  ["O‘rtacha progress", `${stats.averageProgress}%`],
                  ["Yakunlangan kurslar", stats.completedEnrollments],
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
                    <span className="teacher-eyebrow">KURS SAMARADORLIGI</span>
                    <h2>Kurslaringiz</h2>
                  </div>
                  <Link to="/manage/courses">Barchasini boshqarish →</Link>
                </div>

                {courses.length === 0 ? (
                  <div className="teacher-empty">
                    <h3>Hozircha kurslar yo‘q</h3>
                    <p>Birinchi kursingizni yarating.</p>
                    <Link className="teacher-create-button" to="/manage/courses?create=1">Kurs yaratish</Link>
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
                          {course.status === "draft" ? "Qoralama" : "Nashr"}
                        </span>
                        <div className="teacher-course-metric">
                          <span>Talabalar</span>
                          <strong>{course.enrolledStudents}</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>Progress</span>
                          <strong>{course.averageProgress}%</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>Darslar</span>
                          <strong>{course.lessonCount}</strong>
                        </div>
                        <div className="teacher-course-actions">
                          <Link to={`/courses/${course.id}`}>Ko‘rish</Link>
                          <Link to="/manage/courses">Boshqarish</Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="teacher-section">
                <div className="teacher-section-heading">
                  <div>
                    <span className="teacher-eyebrow">SO‘NGGI FAOLLIK</span>
                    <h2>Faollik</h2>
                  </div>
                </div>
                {activity.length === 0 ? (
                  <p className="teacher-empty-inline">Hozircha yangi faollik yo‘q.</p>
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
                              ? "kursni yakunladi"
                              : item.type === "lesson"
                                ? item.action === "reopened"
                                  ? "darsni qayta ochdi"
                                  : "darsni yakunladi"
                                : "kursga yozildi"}: {item.courseTitle}
                          </p>
                        </div>
                        <time>{formatDate(item.date)}</time>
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
