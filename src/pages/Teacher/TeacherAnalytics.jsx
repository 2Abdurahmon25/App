import { useEffect, useState } from "react";
import DashboardSidebar from "../../components/DashboardSidebar.jsx";
import useAuth from "../../context/useAuth.js";
import { getTeacherAnalytics } from "../../api/teacher.js";
import "./Teacher.css";

export default function TeacherAnalytics() {
  const { request } = useAuth();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getTeacherAnalytics(request)
      .then((result) => {
        if (active) {
          setData(result);
          setStatus("ready");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || "Analitikani yuklab bo‘lmadi.");
          setStatus("error");
        }
      });
    return () => {
      active = false;
    };
  }, [request]);

  const trends = data?.enrollmentTrends || [];
  const courses = data?.coursePerformance || [];
  const maxCount = Math.max(1, ...trends.map((item) => item.count));

  return (
    <div className="teacher-page">
      <DashboardSidebar activeItem="analytics" />
      <main className="teacher-main">
        <div className="teacher-content">
          <header className="teacher-heading">
            <div>
              <span className="teacher-eyebrow">ANALITIKA</span>
              <h1>Kurs ko‘rsatkichlari</h1>
              <p>Yozilishlar, progress va kurs yakunlanish ko‘rsatkichlari.</p>
            </div>
          </header>

          {status === "loading" && <p className="teacher-state" role="status">Analitika yuklanmoqda...</p>}
          {status === "error" && <p className="teacher-state teacher-state-error" role="alert">{error}</p>}
          {status === "ready" && (
            <>
              <section className="teacher-analytics-grid">
                <article className="teacher-analytics-card">
                  <span>Jami yozilishlar</span>
                  <strong>{data.totalEnrollments}</strong>
                </article>
                <article className="teacher-analytics-card">
                  <span>O‘rtacha progress</span>
                  <strong>{data.averageProgress}%</strong>
                </article>
                <article className="teacher-analytics-card">
                  <span>Kurslar soni</span>
                  <strong>{courses.length}</strong>
                </article>
              </section>

              <section className="teacher-section">
                <div className="teacher-section-heading">
                  <div>
                    <span className="teacher-eyebrow">TRENGLAR</span>
                    <h2>Yozilishlar tarixi</h2>
                  </div>
                </div>
                {trends.length === 0 ? (
                  <p className="teacher-empty-inline">Yozilish ma’lumotlari hali mavjud emas.</p>
                ) : (
                  <div className="teacher-trend-list">
                    {trends.map((item) => (
                      <div className="teacher-trend-row" key={item.date}>
                        <time>{item.date}</time>
                        <div className="teacher-trend-bar">
                          <span style={{ width: `${Math.round((item.count / maxCount) * 100)}%` }} />
                        </div>
                        <strong>{item.count}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="teacher-section">
                <div className="teacher-section-heading">
                  <div>
                    <span className="teacher-eyebrow">KURS BO‘YICHA</span>
                    <h2>Samaradorlik</h2>
                  </div>
                </div>
                {courses.length === 0 ? (
                  <p className="teacher-empty-inline">Kurslar hali mavjud emas.</p>
                ) : (
                  <div className="teacher-course-table">
                    {courses.map((course) => (
                      <article className="teacher-course-row" key={course.courseId}>
                        <div className="teacher-course-name" style={{ gridColumn: "1 / 3" }}>
                          <strong>{course.title}</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>Yozilishlar</span>
                          <strong>{course.enrollments}</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>Progress</span>
                          <strong>{course.averageProgress}%</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>Yakunlash</span>
                          <strong>{course.completionRate}%</strong>
                        </div>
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
