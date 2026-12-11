import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button.jsx";
import CourseCard from "../components/CourseCard.jsx";
import useAuth from "../context/useAuth.js";
import { getCourses } from "../api/courses.js";
import { getMyEnrollments } from "../api/enrollments.js";
import {
  getCourseCoverImage,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./Dashboard.css";

const navigation = [
  { label: "Overview", section: "overview", icon: "◫" },
  { label: "My Courses", section: "courses", icon: "▤" },
  { label: "Explore Courses", to: "/courses", icon: "⌕" },
  { label: "Assignments", section: "assignments", icon: "□" },
  { label: "Schedule", section: "schedule", icon: "▦" },
  { label: "Messages", section: "messages", icon: "✉" },
  { label: "Grades", section: "grades", icon: "✓" },
  { label: "Certificates", section: "certificates", icon: "◇" },
  { label: "Resources", section: "resources", icon: "▧" },
  { label: "Settings", section: "settings", icon: "⚙" },
  { label: "Help & Support", section: "help", icon: "?" },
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

function getWeeklyEnrollmentActivity(enrollments) {
  const weekdays = ["Ya", "Du", "Se", "Cho", "Pa", "Ju", "Sha"];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const firstDay = new Date(today);
  firstDay.setDate(today.getDate() - 6);
  const activity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(firstDay);
    date.setDate(firstDay.getDate() + index);
    return {
      date,
      label: weekdays[date.getDay()],
      count: 0,
    };
  });

  enrollments.forEach((enrollment) => {
    const enrolledAt = new Date(enrollment.enrolledAt);
    enrolledAt.setHours(0, 0, 0, 0);
    const dayIndex = Math.round((enrolledAt - firstDay) / 86_400_000);
    if (dayIndex >= 0 && dayIndex < activity.length) {
      activity[dayIndex].count += 1;
    }
  });

  return activity;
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
    getMyEnrollments(request)
      .then((items) => {
        if (active) {
          setEnrollmentsState({ status: "ready", items, error: "" });
        }
      })
      .catch((requestError) => {
        if (active) {
          setEnrollmentsState({
            status: "error",
            items: [],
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
  const weeklyActivity = useMemo(
    () => getWeeklyEnrollmentActivity(enrollments),
    [enrollments],
  );
  const highestDailyCount = Math.max(
    1,
    ...weeklyActivity.map((day) => day.count),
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
              className="dashboard-nav-link"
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
                {enrollmentStatus === "ready" ? enrollments.length : "—"}
              </strong>
              <small>Faol yozilishlar</small>
            </article>
            <article className="dashboard-stat-card">
              <span>Tugatilgan kurslar</span>
              <strong>—</strong>
              <small>Natija kuzatuvi mavjud emas</small>
            </article>
            <article className="dashboard-stat-card">
              <span>O‘qish soatlari</span>
              <strong>—</strong>
              <small>Vaqt hisoblagichi mavjud emas</small>
            </article>
            <article className="dashboard-stat-card">
              <span>Topshiriqlar</span>
              <strong>—</strong>
              <small>Topshiriq ma’lumotlari mavjud emas</small>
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
                          <span>Rivojlanish ma’lumoti yo‘q</span>
                          <div aria-label="Kurs rivojlanishi kuzatilmaydi">
                            <span />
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
                  <i aria-hidden="true" /> Kursga yozilishlar
                </span>
              </div>
              {enrollmentStatus === "loading" ? (
                <p className="dashboard-panel-state" role="status">Faollik yuklanmoqda…</p>
              ) : (
                <>
                  <div className="dashboard-chart" role="img" aria-label="So‘nggi yetti kundagi kursga yozilishlar">
                    {weeklyActivity.map((day) => (
                      <div className="dashboard-chart-column" key={day.date.toISOString()}>
                        <span className="dashboard-chart-count">{day.count || ""}</span>
                        <div className="dashboard-chart-track">
                          <span
                            className={day.count ? "has-activity" : ""}
                            style={{ height: `${day.count ? Math.max(12, (day.count / highestDailyCount) * 100) : 0}%` }}
                          />
                        </div>
                        <span className="dashboard-chart-day">{day.label}</span>
                      </div>
                    ))}
                  </div>
                  <p className="dashboard-chart-note">
                    Ko‘rsatkich faqat kursga yozilgan sanalarni aks ettiradi; dars vaqti kuzatilmaydi.
                  </p>
                </>
              )}
            </section>
          </div>

          <div className="dashboard-secondary-grid">
            <section className="dashboard-panel" id="assignments">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">KEYINGI QADAMLAR</span>
                  <h2>Yaqin topshiriqlar</h2>
                </div>
                <span className="dashboard-coming-soon">TOPSHIRIQLAR</span>
              </div>
              <EmptyState>Topshiriq va muddatlar hozircha tizimda mavjud emas.</EmptyState>
            </section>

            <section className="dashboard-panel" id="schedule">
              <div className="dashboard-section-heading">
                <div>
                  <span className="dashboard-section-kicker">REJALASHTIRISH</span>
                  <h2>Yaqin mashg‘ulotlar</h2>
                </div>
                <span className="dashboard-coming-soon">JADVAL</span>
              </div>
              <EmptyState>Darslar jadvali hozircha tizimda mavjud emas.</EmptyState>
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

          <section className="dashboard-tools-panel" aria-label="Boshqa xizmatlar">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-section-kicker">SHAXSIY KABINET</span>
                <h2>Boshqa xizmatlar</h2>
              </div>
            </div>
            <div className="dashboard-tools-grid">
              {[
                ["messages", "Messages", "Xabarlar xizmati hozircha mavjud emas."],
                ["grades", "Grades", "Baholash ma’lumotlari hali kiritilmagan."],
                ["certificates", "Certificates", "Sertifikatlar hozircha mavjud emas."],
                ["resources", "Resources", "O‘quv resurslari hali joylanmagan."],
                ["settings", "Settings", "Hisob sozlamalari bu versiyada mavjud emas."],
                ["help", "Help & Support", "Yordam bo‘limi uchun aloqa ma’lumoti sozlanmagan."],
              ].map(([section, title, description]) => (
                <article className="dashboard-tool-card" id={section} key={section}>
                  <span aria-hidden="true">{navigation.find((item) => item.section === section)?.icon}</span>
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
    </div>
  );
}
