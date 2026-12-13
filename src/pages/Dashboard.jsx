import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button.jsx";
import CourseCard from "../components/CourseCard.jsx";
import useAuth from "../context/useAuth.js";
import { getCourses } from "../api/courses.js";
import { getStudentDashboard } from "../api/enrollments.js";
import {
  getCourseCoverImage,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./Dashboard.css";

const navigation = [
  { label: "Overview", section: "overview", icon: "◫" },
  { label: "My Courses", section: "courses", icon: "▤" },
  { label: "Explore Courses", to: "/courses", icon: "⌕" },
  { label: "Quizzes", section: "quizzes", icon: "✓" },
  { label: "Announcements", section: "announcements", icon: "✉" },
  { label: "Bookmarks", section: "bookmarks", icon: "☆" },
  { label: "Certificates", section: "certificates", icon: "◇" },
  { label: "Settings", to: "/settings", icon: "⚙" },
];
const uzbekMonths = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
];

function getInitials(name) {
  return String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase())
    .join("") || "S";
}

function formatEnrollmentDate(value) {
  const date = new Date(value);
  return `${date.getDate()} ${uzbekMonths[date.getMonth()]}`;
}

function formatActivityDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("uz-UZ", { day: "numeric", month: "short" });
}

function formatCertificateDate(value) {
  if (!value) return "Sana ko‘rsatilmagan";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Sana ko‘rsatilmagan"
    : date.toLocaleDateString("uz-UZ", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
}

function EmptyState({ children }) {
  return <p className="dashboard-empty-state">{children}</p>;
}

export default function Dashboard() {
  const { user, request, logout } = useAuth();
  const navigate = useNavigate();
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
    error: "",
  });
  const [coursesState, setCoursesState] = useState({
    status: "loading",
    items: [],
    error: "",
  });
  const [enrollmentRetry, setEnrollmentRetry] = useState(0);
  const [courseRetry, setCourseRetry] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [selectedCertificate, setSelectedCertificate] = useState(null);
  const [activeSection, setActiveSection] = useState(
    () => window.location.hash.slice(1) || "overview",
  );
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
            throw new Error("Server talaba paneli ma’lumotlarini noto‘g‘ri yubordi.");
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
            error: requestError.message || "Kurslarni yuklab bo‘lmadi.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [isStudent, request, enrollmentRetry]);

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
            error: requestError.message || "Kurslarni yuklab bo‘lmadi.",
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [courseRetry]);

  useEffect(() => {
    function updateActiveSection() {
      setActiveSection(window.location.hash.slice(1) || "overview");
      setIsNavOpen(false);
    }

    window.addEventListener("hashchange", updateActiveSection);
    return () => window.removeEventListener("hashchange", updateActiveSection);
  }, []);

  async function handleLogout() {
    setIsLoggingOut(true);
    setLogoutError("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setLogoutError(requestError.message || "Hisobdan chiqib bo‘lmadi.");
    } finally {
      setIsLoggingOut(false);
    }
  }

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
  const displayName = user?.name || "Hisob egasi";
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

  return (
    <div className="dashboard-page">
      {isNavOpen && (
        <button
          type="button"
          className="dashboard-sidebar-backdrop"
          aria-label="Menyuni yopish"
          onClick={() => setIsNavOpen(false)}
        />
      )}

      <aside className={`dashboard-sidebar ${isNavOpen ? "is-open" : ""}`}>
        <Link className="dashboard-brand" to="/" aria-label="Edu bosh sahifasi">
          edu<span>.</span>
        </Link>

        <p className="dashboard-nav-label">LEARNING SPACE</p>
        <nav className="dashboard-nav" aria-label="Talaba navigatsiyasi">
          {navigation.map((item) => item.to ? (
            <Link
              key={item.label}
              className={`dashboard-nav-link ${item.to === "/settings" ? "dashboard-settings-link" : ""}`}
              to={item.to}
              onClick={() => setIsNavOpen(false)}
            >
              <span className="dashboard-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ) : (
            <a
              key={item.label}
              className={`dashboard-nav-link ${activeSection === item.section ? "is-active" : ""}`}
              href={`#${item.section}`}
              onClick={() => {
                setActiveSection(item.section);
                setIsNavOpen(false);
              }}
            >
              <span className="dashboard-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </a>
          ))}
          {(user?.role === "teacher" || user?.role === "admin") && (
            <Link
              className="dashboard-nav-link"
              to="/manage/courses"
              onClick={() => setIsNavOpen(false)}
            >
              <span className="dashboard-nav-icon" aria-hidden="true">✎</span>
              <span>Kurslarni boshqarish</span>
            </Link>
          )}
        </nav>

        <div className="dashboard-sidebar-footer">
          <div className="dashboard-profile">
            <span className="dashboard-avatar" aria-hidden="true">
              {getInitials(displayName)}
            </span>
            <span className="dashboard-profile-copy">
              <strong>{displayName}</strong>
              <small>{user?.email || "Student account"}</small>
            </span>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="dashboard-logout"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <span aria-hidden="true">↪</span>
            {isLoggingOut ? "Chiqilmoqda..." : "Hisobdan chiqish"}
          </Button>
          {logoutError && <p className="dashboard-logout-error" role="alert">{logoutError}</p>}
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-mobile-header">
          <button
            className="dashboard-menu-toggle"
            type="button"
            aria-label={isNavOpen ? "Menyuni yopish" : "Menyuni ochish"}
            aria-expanded={isNavOpen}
            onClick={() => setIsNavOpen((open) => !open)}
          >
            <span aria-hidden="true">☰</span>
          </button>
          <Link className="dashboard-brand" to="/">
            edu<span>.</span>
          </Link>
          <span className="dashboard-mobile-avatar" aria-label={displayName}>
            {getInitials(displayName)}
          </span>
        </header>

        <div className="dashboard-content">
          <section className="dashboard-welcome" id="overview">
            <div>
              <span className="dashboard-eyebrow">STUDENT OVERVIEW</span>
              <h1>Assalomu alaykum, {displayName.split(" ")[0]}.</h1>
              <p>Bugun o‘rganish uchun yaxshi kun. Qaysi maqsad sari intilasiz?</p>
            </div>
            <Link className="dashboard-explore-button" to="/courses">
              Kurslarni ko‘rish <span aria-hidden="true">→</span>
            </Link>
          </section>

          <section className="dashboard-stat-grid" aria-label="O‘qish ko‘rsatkichlari">
            <article className="dashboard-stat-card">
              <span>Yozilgan kurslar</span>
              <strong>
                {enrollmentStatus === "ready" ? enrollmentsState.stats.totalEnrolled : "—"}
              </strong>
              <small>Jami yozilishlar</small>
            </article>
            <article className="dashboard-stat-card">
              <span>Tugatilgan kurslar</span>
              <strong>{enrollmentStatus === "ready" ? enrollmentsState.stats.completedCount : "—"}</strong>
              <small>Haqiqiy yakunlangan darslar asosida</small>
            </article>
            <article className="dashboard-stat-card">
              <span>Umumiy o‘zlashtirish</span>
              <strong>
                {enrollmentStatus === "ready" && enrollmentsState.stats.overallProgress != null
                  ? `${enrollmentsState.stats.overallProgress}%`
                  : "—"}
              </strong>
              <small>
                {enrollmentStatus === "ready"
                  ? enrollmentsState.stats.totalLessons > 0
                    ? `${enrollmentsState.stats.totalCompletedLessons} / ${enrollmentsState.stats.totalLessons} dars`
                    : "Kurslarda darslar mavjud emas"
                  : "Ma’lumot yuklanmoqda"}
              </small>
            </article>
          </section>

          {enrollmentStatus === "error" && (
            <div className="dashboard-alert" role="alert">
              <span>{enrollmentsState.error}</span>
              <button type="button" onClick={retryEnrollments}>
                Qayta urinish
              </button>
            </div>
          )}

          <div className="dashboard-primary-grid">
            <section className="dashboard-panel dashboard-continue-panel" id="courses">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">SIZNING YO‘LINGIZ</span>
                  <h2>O‘qishni davom ettiring</h2>
                </div>
                <Link to="/courses">Kurslar kutubxonasi <span aria-hidden="true">→</span></Link>
              </div>

              {enrollmentStatus === "loading" && (
                <p className="dashboard-panel-state" role="status">Kurslaringiz yuklanmoqda…</p>
              )}
              {enrollmentStatus === "ready" && enrollments.length === 0 && (
                <div className="dashboard-panel-state dashboard-empty-action">
                  <p>Hali kursga yozilmagansiz. O‘zingizga mos kursni tanlang.</p>
                  <Link className="dashboard-inline-button" to="/courses">Kurslarni ko‘rish</Link>
                </div>
              )}
              {enrollmentStatus === "ready" && enrollments.length > 0 && (
                <div className="dashboard-enrolled-list">
                  {enrollments.slice(0, 4).map((enrollment) => {
                    const course = enrollment.course;
                    if (!course) return null;
                    const courseId = course._id || course.id;
                    const enrolledAt = enrollment.enrolledAt
                      ? formatEnrollmentDate(enrollment.enrolledAt)
                      : "";

                    return (
                      <article className="dashboard-enrolled-course" key={enrollment._id || courseId}>
                        <Link
                          className="dashboard-enrolled-image"
                          to={`/courses/${encodeURIComponent(courseId)}`}
                          aria-label={`${course.title} kursini ochish`}
                        >
                          <img src={getCourseCoverImage(course)} alt="" loading="lazy" />
                        </Link>
                        <div className="dashboard-enrolled-copy">
                          <span>{getLocalizedCourseCategory(course)}</span>
                          <h3>{course.title}</h3>
                          <p>{enrolledAt ? `${enrolledAt} sanasida yozilgan` : "Faol yozilish"}</p>
                        </div>
                        <div className="dashboard-enrolled-progress">
                          <span>
                            {enrollment.totalLessons > 0
                              ? `${enrollment.completedLessonsCount} / ${enrollment.totalLessons} dars · ${enrollment.progressPercent}%`
                              : "Kurs darslari kiritilmagan"}
                          </span>
                          <div
                            role="progressbar"
                            aria-label={`${course.title} kursi bo‘yicha rivojlanish`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={enrollment.progressPercent}
                          >
                            <span style={{ width: `${enrollment.progressPercent}%` }} />
                          </div>
                        </div>
                        <Link
                          className="dashboard-course-open"
                          to={`/courses/${encodeURIComponent(courseId)}`}
                        >
                          Ochish <span aria-hidden="true">↗</span>
                        </Link>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="dashboard-panel dashboard-activity-panel">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">SO‘NGGI 7 KUN</span>
                  <h2>O‘qish faolligi</h2>
                </div>
                <span className="dashboard-chart-legend">
                <i aria-hidden="true" /> Yakunlangan darslar
                </span>
              </div>
              {enrollmentStatus === "loading" ? (
                <p className="dashboard-panel-state" role="status">Faollik yuklanmoqda…</p>
              ) : enrollmentStatus === "error" ? (
                <p className="dashboard-panel-state">Faollikni yuklab bo‘lmadi.</p>
              ) : (
                <>
                  <div className="dashboard-chart" role="img" aria-label="So‘nggi yetti kundagi yakunlangan darslar">
                    {weeklyActivity.map((day) => (
                      <div className="dashboard-chart-column" key={day.dateKey}>
                        <span className="dashboard-chart-count">{day.lessonsCompleted || ""}</span>
                        <div className="dashboard-chart-track">
                          <span
                            className={day.lessonsCompleted ? "has-activity" : ""}
                            style={{ height: `${day.lessonsCompleted ? Math.max(12, (day.lessonsCompleted / highestDailyCount) * 100) : 0}%` }}
                          />
                        </div>
                        <span className="dashboard-chart-day">{day.label}</span>
                      </div>
                    ))}
                  </div>
                  <p className="dashboard-chart-note">
                    Ko‘rsatkich yakunlangan darslarni aks ettiradi. Bekor qilingan yakunlar tarixda qayta ochish sifatida ko‘rsatiladi.
                  </p>
                  {enrollmentsState.recentActivity.length > 0 ? (
                    <ul className="dashboard-recent-activity">
                      {enrollmentsState.recentActivity.slice(0, 5).map((activity, index) => (
                        <li key={`${activity.lessonId}-${activity.completedAt}-${index}`}>
                          <span>
                            {activity.action === "reopened" ? "Dars qayta ochildi" : "Dars yakunlandi"}
                          </span>
                          <strong>{activity.courseTitle}</strong>
                          <time>{formatActivityDate(activity.completedAt)}</time>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="dashboard-chart-note">Hali dars faolligi qayd etilmagan.</p>
                  )}
                </>
              )}
            </section>
          </div>

          <div className="dashboard-secondary-grid">
            <section className="dashboard-panel" id="quizzes">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">BILIMNI SINANG</span>
                  <h2>Mavjud quizlar</h2>
                </div>
                <span className="dashboard-coming-soon">QUIZ</span>
              </div>
              {enrollmentStatus === "loading" ? (
                <p className="dashboard-panel-state" role="status">Quizlar yuklanmoqda…</p>
              ) : enrollmentsState.availableQuizzes.length === 0 ? (
                <EmptyState>Yozilgan kurslarda hali e’lon qilingan quiz yo‘q.</EmptyState>
              ) : (
                <div className="dashboard-learning-list">
                  {enrollmentsState.availableQuizzes.slice(0, 5).map((quiz) => (
                    <Link
                      key={quiz._id}
                      to={quiz.lesson
                        ? `/courses/${encodeURIComponent(quiz.course?._id || quiz.course)}/lessons/${encodeURIComponent(quiz.lesson)}/quizzes/${encodeURIComponent(quiz._id)}`
                        : `/courses/${encodeURIComponent(quiz.course?._id || quiz.course)}`}
                      className="dashboard-learning-row"
                    >
                      <span>QUIZ</span>
                      <div><strong>{quiz.title}</strong><small>{quiz.course?.title || "Kurs"}</small></div>
                      <b>{quiz.passingScore}%</b>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="dashboard-panel" id="announcements">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">KURS YANGILIKLARI</span>
                  <h2>E’lonlar</h2>
                </div>
                <span className="dashboard-coming-soon">SO‘NGGI</span>
              </div>
              {enrollmentStatus === "loading" ? (
                <p className="dashboard-panel-state" role="status">E’lonlar yuklanmoqda…</p>
              ) : enrollmentsState.recentAnnouncements.length === 0 ? (
                <EmptyState>Kurslardan yangi e’lonlar yo‘q.</EmptyState>
              ) : (
                <div className="dashboard-learning-list">
                  {enrollmentsState.recentAnnouncements.slice(0, 5).map((item) => (
                    <article key={item._id} className="dashboard-announcement-row">
                      {item.pinned && <span>MAHKAMLANGAN</span>}
                      <strong>{item.title}</strong>
                      <p>{item.message}</p>
                      <small>{item.course?.title || "Kurs"} · {item.teacher?.name || "O‘qituvchi"} · {formatActivityDate(item.createdAt)}</small>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="dashboard-secondary-grid">
            <section className="dashboard-panel" id="quiz-results">
              <div className="dashboard-section-heading"><div><span className="dashboard-section-kicker">OXIRGI NATIJALAR</span><h2>Quiz natijalari</h2></div></div>
              {enrollmentsState.recentQuizResults.length === 0 ? <EmptyState>Hali quiz topshirilmagan.</EmptyState> : (
                <div className="dashboard-learning-list">
                  {enrollmentsState.recentQuizResults.slice(0, 5).map((attempt)=>(
                    <article key={attempt._id} className="dashboard-learning-row dashboard-result-row">
                      <span>{attempt.passed?"O‘TDI":"O‘TMADI"}</span>
                      <div><strong>{attempt.quiz?.title||"Quiz"}</strong><small>{attempt.course?.title||"Kurs"} · {formatActivityDate(attempt.submittedAt)}</small></div>
                      <b>{attempt.score}%</b>
                    </article>
                  ))}
                </div>
              )}
            </section>
            <section className="dashboard-panel" id="bookmarks">
              <div className="dashboard-section-heading"><div><span className="dashboard-section-kicker">SAQLANGAN</span><h2>Xatcho‘p darslar</h2></div></div>
              {enrollmentsState.bookmarkedLessons.length === 0 ? <EmptyState>Saqlangan darslar yo‘q.</EmptyState> : (
                <div className="dashboard-learning-list">
                  {enrollmentsState.bookmarkedLessons.slice(0, 5).map((bookmark)=>(
                    <Link key={bookmark._id} className="dashboard-learning-row" to={`/courses/${encodeURIComponent(bookmark.course?._id||bookmark.course)}/lessons/${encodeURIComponent(bookmark.lesson)}`}>
                      <span>SAQLANGAN</span><div><strong>Dars {String(bookmark.lesson).slice(-4)}</strong><small>{bookmark.course?.title||"Kurs"}</small></div><b>Ochish</b>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="dashboard-recommendations" id="recommendations">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-section-kicker">YANGI IMKONIYATLAR</span>
                <h2>Siz uchun tavsiya etilgan kurslar</h2>
              </div>
              <Link to="/courses">Barchasini ko‘rish <span aria-hidden="true">→</span></Link>
            </div>

            {coursesState.status === "loading" && (
              <p className="dashboard-panel-state" role="status">Kurslar yuklanmoqda…</p>
            )}
            {coursesState.status === "error" && (
              <div className="dashboard-alert" role="alert">
                <span>{coursesState.error}</span>
                <button type="button" onClick={retryCourses}>
                  Qayta urinish
                </button>
              </div>
            )}
            {coursesState.status === "ready" && recommendations.length === 0 && (
              <EmptyState>
                {coursesState.items.length
                  ? "Barcha mavjud kurslarga yozilgansiz."
                  : "Hozircha tavsiya qilinadigan kurslar yo‘q."}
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
                <span className="dashboard-section-kicker">ERISHILGAN YUTUQLAR</span>
                <h2>Sertifikatlar</h2>
              </div>
            </div>
            {enrollmentStatus === "loading" ? (
              <p className="dashboard-panel-state" role="status">Sertifikatlar yuklanmoqda…</p>
            ) : enrollmentStatus === "error" ? (
              <p className="dashboard-panel-state">Sertifikatlarni yuklab bo‘lmadi.</p>
            ) : completedEnrollments.length === 0 ? (
              <EmptyState>Kursni yakunlaganingizda sertifikatlaringiz shu yerda ko‘rinadi.</EmptyState>
            ) : (
              <div className="dashboard-certificate-grid">
                {completedEnrollments.map((enrollment) => (
                  <article
                    className="dashboard-certificate-card"
                    key={enrollment._id || enrollment.course?._id}
                  >
                    <span className="dashboard-certificate-icon" aria-hidden="true">◇</span>
                    <div>
                      <span className="dashboard-certificate-label">YAKUNLANGAN KURS</span>
                      <h3>{enrollment.course?.title || "Kurs"}</h3>
                      <p>{formatCertificateDate(enrollment.completedAt)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCertificate(enrollment)}
                    >
                      Sertifikatni ko‘rish
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="dashboard-tools-panel" aria-label="Boshqa xizmatlar">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-section-kicker">SHAXSIY KABINET</span>
                <h2>Boshqa xizmatlar</h2>
              </div>
            </div>
            <div className="dashboard-tools-grid">
              {[
                ["messages", "✉", "Messages", "Xabarlar xizmati hozircha mavjud emas."],
                ["grades", "✓", "Grades", "Baholash ma’lumotlari hali kiritilmagan."],
                ["resources", "▧", "Resources", "O‘quv resurslari hali joylanmagan."],
                ["help", "?", "Help & Support", "Yordam bo‘limi uchun aloqa ma’lumoti sozlanmagan."],
              ].map(([section, icon, title, description]) => (
                <article className="dashboard-tool-card" id={section} key={section}>
                  <span aria-hidden="true">{icon}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                </article>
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
              <button type="button" onClick={() => setSelectedCertificate(null)}>Yopish</button>
              <button type="button" onClick={() => window.print()}>Chop etish / PDF saqlash</button>
            </div>
            <article className="dashboard-certificate">
              <span className="dashboard-certificate-brand">edu<span>.</span></span>
              <p className="dashboard-certificate-kicker">MUVAFFAQIYAT SERTIFIKATI</p>
              <h2 id="certificate-title">Kursni muvaffaqiyatli yakunladi</h2>
              <p className="dashboard-certificate-caption">Ushbu sertifikat quyidagiga taqdim etiladi</p>
              <p className="dashboard-certificate-student">{user?.name || "Talaba"}</p>
              <p className="dashboard-certificate-caption">quyidagi kursni tugatgani uchun</p>
              <p className="dashboard-certificate-course">
                {selectedCertificate.course?.title || "Kurs"}
              </p>
              <div className="dashboard-certificate-details">
                <span>
                  <small>O‘qituvchi</small>
                  <strong>{selectedCertificate.course?.teacher?.name || "Ko‘rsatilmagan"}</strong>
                </span>
                <span>
                  <small>Tugallangan sana</small>
                  <strong>{formatCertificateDate(selectedCertificate.completedAt)}</strong>
                </span>
              </div>
            </article>
          </section>
        </div>
      )}
    </div>
  );
}
