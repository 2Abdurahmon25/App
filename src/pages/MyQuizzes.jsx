import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import { getMyEnrollments } from "../api/enrollments.js";
import { getCourseQuizzes } from "../api/learning.js";
import "./MyQuizzes.css";

function normalizeQuizItem(quiz, course) {
  const attempts = Array.isArray(quiz.attempts) ? quiz.attempts : [];
  const latestAttempt = quiz.latestAttempt || attempts[0] || null;
  const attemptsUsed = typeof quiz.attemptsUsed === "number"
    ? quiz.attemptsUsed
    : attempts.length;
  const bestScore = typeof quiz.bestScore === "number"
    ? quiz.bestScore
    : latestAttempt && typeof latestAttempt.score === "number"
      ? latestAttempt.score
      : null;
  const isCompleted = Boolean(quiz.passed || quiz.completed || attemptsUsed > 0);
  const questionCount = typeof quiz.questionCount === "number"
    ? quiz.questionCount
    : Array.isArray(quiz.questions)
      ? quiz.questions.length
      : null;
  const durationMinutes = quiz.timeLimitMinutes ?? quiz.durationMinutes ?? null;

  return {
    id: String(quiz._id || quiz.id),
    title: quiz.title || "Test",
    courseId: String(course._id || course.id),
    courseTitle: course.title || "Kurs",
    courseCategory: course.category || "",
    lessonId: quiz.lesson ? String(quiz.lesson._id || quiz.lesson) : null,
    difficulty: quiz.difficulty || course.difficulty || "",
    questionCount,
    durationMinutes,
    attempts,
    latestAttempt,
    attemptsUsed,
    maxAttempts: quiz.maxAttempts ?? null,
    bestScore,
    passed: Boolean(quiz.passed || latestAttempt?.passed),
    isCompleted,
  };
}

export default function MyQuizzes() {
  const { request } = useAuth();
  const [quizzes, setQuizzes] = useState([]);
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const enrollments = await getMyEnrollments(request);
      const enrolledCourses = enrollments
        .map((e) => e.course)
        .filter((c) => c && (c._id || c.id));
      setCourses(enrolledCourses);

      const results = await Promise.allSettled(
        enrolledCourses.map(async (course) => {
          const courseId = String(course._id || course.id);
          const data = await getCourseQuizzes(request, courseId);
          const list = Array.isArray(data?.quizzes) ? data.quizzes : Array.isArray(data) ? data : [];
          return list.map((q) => normalizeQuizItem(q, course));
        }),
      );

      const merged = [];
      for (const res of results) {
        if (res.status === "fulfilled") merged.push(...res.value);
      }
      setQuizzes(merged);
    } catch (err) {
      setError(err?.message || "Testlarni yuklashda xatolik yuz berdi.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadQuizzes();
    });
    return () => {
      cancelled = true;
    };
  }, [loadQuizzes]);

  const summary = useMemo(() => {
    const total = quizzes.length;
    const completed = quizzes.filter((q) => q.isCompleted).length;
    const available = total - completed;
    const totalAttempts = quizzes.reduce((sum, q) => sum + q.attemptsUsed, 0);
    return { total, completed, available, totalAttempts };
  }, [quizzes]);

  const filteredQuizzes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quizzes.filter((item) => {
      if (courseFilter && item.courseId !== courseFilter) return false;
      if (statusFilter === "available" && item.isCompleted) return false;
      if (statusFilter === "completed" && !item.isCompleted) return false;
      if (q && !item.title.toLowerCase().includes(q) && !item.courseTitle.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [quizzes, search, courseFilter, statusFilter]);

  const availableList = filteredQuizzes.filter((q) => !q.isCompleted);
  const completedList = filteredQuizzes.filter((q) => q.isCompleted);

  const renderQuizCard = (quiz) => {
    const targetUrl = quiz.lessonId
      ? `/courses/${quiz.courseId}/lessons/${quiz.lessonId}/quizzes/${quiz.id}`
      : `/courses/${quiz.courseId}/quizzes/${quiz.id}`;

    return (
      <article key={`${quiz.courseId}-${quiz.id}`} className="my-quiz-card">
        <div className="my-quiz-card-top">
          <span className="my-quiz-course-tag">{quiz.courseTitle}</span>
          <span className={`my-quiz-status ${quiz.passed ? "is-passed" : quiz.isCompleted ? "is-done" : "is-available"}`}>
            {quiz.passed ? "Topshirildi" : quiz.isCompleted ? "Yakunlangan" : "Mavjud"}
          </span>
        </div>

        <h3 className="my-quiz-title">{quiz.title}</h3>

        <div className="my-quiz-meta">
          {quiz.questionCount !== null && <span>{quiz.questionCount} savol</span>}
          {quiz.durationMinutes !== null && <span>{quiz.durationMinutes} daqiqa</span>}
          {quiz.difficulty && <span>{quiz.difficulty}</span>}
        </div>

        {(quiz.attemptsUsed > 0 || quiz.bestScore !== null) && (
          <div className="my-quiz-results">
            {quiz.bestScore !== null && (
              <div className="my-quiz-score">
                <span>Eng yuqori natija</span>
                <strong>{quiz.bestScore}%</strong>
              </div>
            )}
            <div className="my-quiz-attempts-count">
              <span>Urinishlar</span>
              <strong>
                {quiz.attemptsUsed}
                {quiz.maxAttempts ? ` / ${quiz.maxAttempts}` : ""}
              </strong>
            </div>
          </div>
        )}

        {quiz.attempts.length > 0 && (
          <ul className="my-quiz-history" aria-label="Urinishlar tarixi">
            {quiz.attempts.slice(0, 3).map((att, idx) => (
              <li key={att._id || att.id || idx}>
                <span>#{quiz.attempts.length - idx} urinish</span>
                <span>{typeof att.score === "number" ? `${att.score}%` : "—"}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="my-quiz-actions">
          <Link className="btn btn-primary" to={targetUrl}>
            {quiz.isCompleted ? "Natijani ko‘rish / Qayta topshirish" : "Testni boshlash"}
          </Link>
        </div>
      </article>
    );
  };

  return (
    <div className="my-quizzes-page">
      <DashboardSidebar activeItem="quizzes" />
      <main className="my-quizzes-main">
        <header className="my-quizzes-header">
          <div>
            <p className="my-quizzes-eyebrow">Baholash markazi</p>
            <h1>Mening testlarim</h1>
          </div>
          <Link className="btn btn-secondary" to="/courses">
            Kurslar katalogi
          </Link>
        </header>

        <section className="my-quizzes-summary" aria-label="Testlar statistikasi">
          <div className="my-quiz-stat">
            <span>Jami testlar</span>
            <strong>{summary.total}</strong>
          </div>
          <div className="my-quiz-stat">
            <span>Mavjud</span>
            <strong>{summary.available}</strong>
          </div>
          <div className="my-quiz-stat">
            <span>Topshirilgan</span>
            <strong>{summary.completed}</strong>
          </div>
          <div className="my-quiz-stat">
            <span>Jami urinishlar</span>
            <strong>{summary.totalAttempts}</strong>
          </div>
        </section>

        <section className="my-quizzes-controls" aria-label="Qidiruv va filtrlar">
          <input
            type="search"
            className="my-quizzes-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Test yoki kurs nomi bo‘yicha qidirish..."
            aria-label="Test yoki kurs nomi bo‘yicha qidirish"
          />

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            aria-label="Kurs bo‘yicha filtr"
          >
            <option value="">Barcha kurslar</option>
            {courses.map((c) => (
              <option key={c._id || c.id} value={String(c._id || c.id)}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Holat bo‘yicha filtr"
          >
            <option value="all">Barcha holatlar</option>
            <option value="available">Mavjud testlar</option>
            <option value="completed">Topshirilgan testlar</option>
          </select>
        </section>

        {loading && (
          <div className="my-quizzes-state" role="status">
            Testlar yuklanmoqda...
          </div>
        )}

        {!loading && error && (
          <div className="my-quizzes-state is-error" role="alert">
            <p>{error}</p>
            <button type="button" className="btn btn-primary" onClick={loadQuizzes}>
              Qayta urinish
            </button>
          </div>
        )}

        {!loading && !error && filteredQuizzes.length === 0 && (
          <div className="my-quizzes-state">
            <p>Hozircha mos testlar topilmadi.</p>
            <Link className="btn btn-secondary" to="/courses">
              Kurslarga yozilish
            </Link>
          </div>
        )}

        {!loading && !error && availableList.length > 0 && (
          <section className="my-quizzes-section" aria-labelledby="available-quizzes-heading">
            <h2 id="available-quizzes-heading">Mavjud testlar ({availableList.length})</h2>
            <div className="my-quizzes-grid">{availableList.map(renderQuizCard)}</div>
          </section>
        )}

        {!loading && !error && completedList.length > 0 && (
          <section className="my-quizzes-section" aria-labelledby="completed-quizzes-heading">
            <h2 id="completed-quizzes-heading">Topshirilgan testlar ({completedList.length})</h2>
            <div className="my-quizzes-grid">{completedList.map(renderQuizCard)}</div>
          </section>
        )}
      </main>
    </div>
  );
}
