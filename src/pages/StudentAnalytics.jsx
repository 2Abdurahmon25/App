import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import { getMyEnrollments, getStudentDashboard } from "../api/enrollments.js";
import { getCourseQuizzes } from "../api/learning.js";
import "./StudentAnalytics.css";

function getCourseProgress(enrollment) {
  if (typeof enrollment.progress === "number") {
    return Math.min(100, Math.max(0, Math.round(enrollment.progress)));
  }
  const total = Array.isArray(enrollment.course?.lessons)
    ? enrollment.course.lessons.length
    : enrollment.totalLessons || 0;
  const done = Array.isArray(enrollment.completedLessons)
    ? enrollment.completedLessons.length
    : enrollment.completedCount || 0;
  if (!total) return 0;
  return Math.min(100, Math.round((done / total) * 100));
}

export default function StudentAnalytics() {
  const { request } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [quizScores, setQuizScores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dashRes, enrollRes] = await Promise.allSettled([
        getStudentDashboard(request),
        getMyEnrollments(request),
      ]);

      if (dashRes.status === "fulfilled") {
        setDashboard(dashRes.value);
      }

      const items = enrollRes.status === "fulfilled" ? enrollRes.value : [];
      setEnrollments(items);

      if (enrollRes.status === "rejected" && dashRes.status === "rejected") {
        throw new Error(enrollRes.reason?.message || "Tahlil ma’lumotlarini yuklab bo‘lmadi.");
      }

      const courses = items.map((e) => e.course).filter((c) => c && (c._id || c.id));
      const quizResults = await Promise.allSettled(
        courses.map(async (course) => {
          const courseId = String(course._id || course.id);
          const data = await getCourseQuizzes(request, courseId);
          const list = Array.isArray(data?.quizzes) ? data.quizzes : Array.isArray(data) ? data : [];
          return list
            .map((q) => {
              const score = typeof q.bestScore === "number"
                ? q.bestScore
                : typeof q.latestAttempt?.score === "number"
                  ? q.latestAttempt.score
                  : null;
              if (score === null) return null;
              return {
                id: String(q._id || q.id),
                title: q.title || "Test",
                courseTitle: course.title || "Kurs",
                score,
              };
            })
            .filter(Boolean);
        }),
      );

      const mergedScores = [];
      for (const res of quizResults) {
        if (res.status === "fulfilled") mergedScores.push(...res.value);
      }
      setQuizScores(mergedScores);
    } catch (err) {
      setError(err?.message || "Tahlil ma’lumotlarini yuklashda xatolik yuz berdi.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadAnalytics();
    });
    return () => {
      cancelled = true;
    };
  }, [loadAnalytics]);

  const stats = useMemo(() => {
    const enrolledCount = enrollments.length;
    const completedCourses = enrollments.filter((e) => getCourseProgress(e) >= 100 || e.completed).length;
    const completedLessons = enrollments.reduce((sum, e) => {
      if (Array.isArray(e.completedLessons)) return sum + e.completedLessons.length;
      if (typeof e.completedCount === "number") return sum + e.completedCount;
      return sum;
    }, 0);
    const avgProgress = enrolledCount
      ? Math.round(enrollments.reduce((sum, e) => sum + getCourseProgress(e), 0) / enrolledCount)
      : 0;
    const avgQuizScore = quizScores.length
      ? Math.round(quizScores.reduce((sum, q) => sum + q.score, 0) / quizScores.length)
      : null;

    return { enrolledCount, completedCourses, completedLessons, avgProgress, avgQuizScore };
  }, [enrollments, quizScores]);

  const recentHistory = useMemo(() => {
    return [...enrollments]
      .filter((e) => e.updatedAt || e.lastAccessedAt || e.enrolledAt)
      .sort((a, b) => {
        const da = new Date(a.lastAccessedAt || a.updatedAt || a.enrolledAt).getTime();
        const db = new Date(b.lastAccessedAt || b.updatedAt || b.enrolledAt).getTime();
        return db - da;
      })
      .slice(0, 5);
  }, [enrollments]);

  return (
    <div className="student-analytics-page">
      <DashboardSidebar activeItem="analytics" />
      <main className="student-analytics-main">
        <header className="student-analytics-header">
          <div>
            <p className="student-analytics-eyebrow">O‘quv tahlili</p>
            <h1>Mening natijalarim</h1>
          </div>
          <div className="student-analytics-header-actions">
            <Link className="btn btn-secondary" to="/quizzes">Mening testlarim</Link>
            <Link className="btn btn-primary" to="/courses">Kurslar</Link>
          </div>
        </header>

        {loading && (
          <div className="analytics-state" role="status">Tahlil ma’lumotlari yuklanmoqda...</div>
        )}

        {!loading && error && (
          <div className="analytics-state is-error" role="alert">
            <p>{error}</p>
            <button type="button" className="btn btn-primary" onClick={loadAnalytics}>
              Qayta urinish
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            <section className="analytics-kpi-grid" aria-label="Umumiy ko‘rsatkichlar">
              <div className="analytics-kpi-card">
                <span>Umumiy o‘zlashtirish</span>
                <strong>{stats.avgProgress}%</strong>
              </div>
              <div className="analytics-kpi-card">
                <span>Yozilgan kurslar</span>
                <strong>{stats.enrolledCount}</strong>
              </div>
              <div className="analytics-kpi-card">
                <span>Tugatilgan kurslar</span>
                <strong>{stats.completedCourses}</strong>
              </div>
              <div className="analytics-kpi-card">
                <span>Tugatilgan darslar</span>
                <strong>{stats.completedLessons}</strong>
              </div>
              <div className="analytics-kpi-card">
                <span>O‘rtacha test natijasi</span>
                <strong>{stats.avgQuizScore !== null ? `${stats.avgQuizScore}%` : "—"}</strong>
              </div>
            </section>

            <div className="analytics-panels">
              <section className="analytics-panel" aria-labelledby="course-progress-heading">
                <h2 id="course-progress-heading">Kurslar bo‘yicha o‘sish</h2>
                {enrollments.length === 0 ? (
                  <p className="analytics-empty">Hozircha yozilgan kurslar yo‘q.</p>
                ) : (
                  <div className="analytics-bar-list">
                    {enrollments.map((e) => {
                      const pct = getCourseProgress(e);
                      const courseId = String(e.course?._id || e.course?.id || e._id);
                      return (
                        <div key={courseId} className="analytics-bar-item">
                          <div className="analytics-bar-label">
                            <Link to={`/courses/${courseId}`}>{e.course?.title || "Kurs"}</Link>
                            <span>{pct}%</span>
                          </div>
                          <div className="analytics-bar-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                            <div className="analytics-bar-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="analytics-panel" aria-labelledby="quiz-trends-heading">
                <h2 id="quiz-trends-heading">Test natijalari</h2>
                {quizScores.length === 0 ? (
                  <p className="analytics-empty">Hozircha topshirilgan testlar yo‘q.</p>
                ) : (
                  <div className="analytics-bar-list">
                    {quizScores.slice(0, 6).map((q) => (
                      <div key={q.id} className="analytics-bar-item">
                        <div className="analytics-bar-label">
                          <span>{q.title}</span>
                          <span>{q.score}%</span>
                        </div>
                        <div className="analytics-bar-track">
                          <div className="analytics-bar-fill is-quiz" style={{ width: `${Math.min(100, q.score)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="analytics-panels">
              <section className="analytics-panel" aria-labelledby="recent-history-heading">
                <h2 id="recent-history-heading">So‘nggi o‘quv faoliyati</h2>
                {recentHistory.length === 0 ? (
                  <p className="analytics-empty">So‘nggi faoliyat tarixi mavjud emas.</p>
                ) : (
                  <ul className="analytics-history-list">
                    {recentHistory.map((e) => {
                      const courseId = String(e.course?._id || e.course?.id || e._id);
                      const dateStr = new Date(
                        e.lastAccessedAt || e.updatedAt || e.enrolledAt,
                      ).toLocaleDateString();
                      return (
                        <li key={courseId}>
                          <Link to={`/courses/${courseId}`}>{e.course?.title || "Kurs"}</Link>
                          <span>{dateStr}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="analytics-panel" aria-labelledby="milestones-heading">
                <h2 id="milestones-heading">Yutuqlar va ko‘rsatkichlar</h2>
                {dashboard ? (
                  <div className="analytics-milestones">
                    {typeof dashboard.streak === "number" && (
                      <div className="analytics-milestone">
                        <span>Ketma-ketlik</span>
                        <strong>{dashboard.streak} kun</strong>
                      </div>
                    )}
                    {typeof dashboard.sparks === "number" && (
                      <div className="analytics-milestone">
                        <span>Oltin (Sparks)</span>
                        <strong>{dashboard.sparks}</strong>
                      </div>
                    )}
                    {typeof dashboard.xp === "number" && (
                      <div className="analytics-milestone">
                        <span>Tajriba (XP)</span>
                        <strong>{dashboard.xp}</strong>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="analytics-empty">Yutuq ma’lumotlari mavjud emas.</p>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
