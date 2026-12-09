import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import Navbar from "../components/Navbar";
import useAuth from "../context/useAuth.js";
import { getMyEnrollments } from "../api/enrollments.js";
import { getLocalizedCourseCategory } from "../utils/course.js";
import "./Dashboard.css";

const roleLabels = {
  student: "O‘quvchi",
  teacher: "O‘qituvchi",
  admin: "Administrator",
};

export default function Dashboard() {
  const { user, request, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [enrollments, setEnrollments] = useState([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(
    user?.role === "student",
  );
  const [enrollmentsError, setEnrollmentsError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const isStudent = user?.role === "student";

  useEffect(() => {
    if (!isStudent) {
      return;
    }

    let active = true;

    getMyEnrollments(request)
      .then((items) => {
        if (active) {
          setEnrollments(items);
          setEnrollmentsLoading(false);
        }
      })
      .catch((requestError) => {
        if (active) {
          setEnrollmentsError(
            requestError.message || "Yozilgan kurslarni yuklab bo‘lmadi.",
          );
          setEnrollmentsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isStudent, request, retryCount]);

  async function handleLogout() {
    setIsLoggingOut(true);
    setError("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Hisobdan chiqib bo‘lmadi.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="dashboard-page">
      <Navbar />
      <main className="dashboard-main">
        <section className="dashboard-account-card">
          <div className="dashboard-account-info">
            <span className="dashboard-role-badge">
              {roleLabels[user?.role] || "Foydalanuvchi"}
            </span>
            <h1>Salom, {user?.name}</h1>
            <p>Shaxsiy ta’lim kabinetingizga xush kelibsiz.</p>
          </div>

          <div className="dashboard-account-actions">
            <Link className="btn btn-secondary" to="/#courses">
              Barcha kurslarni ko‘rish
            </Link>
            <Button type="button" onClick={handleLogout} disabled={isLoggingOut}>
              {isLoggingOut ? "Chiqilmoqda..." : "Hisobdan chiqish"}
            </Button>
          </div>

          {error && (
            <p className="dashboard-account-error" role="alert">
              {error}
            </p>
          )}
        </section>

        {isStudent && (
          <section
            className="dashboard-enrollments-section"
            aria-labelledby="dashboard-enrollments-heading"
          >
            <div className="dashboard-section-header">
              <h2 id="dashboard-enrollments-heading">Mening kurslarim</h2>
              {!enrollmentsLoading && !enrollmentsError && (
                <span className="dashboard-enrollment-count">
                  {enrollments.length} ta kurs
                </span>
              )}
            </div>

            {enrollmentsLoading && (
              <div className="dashboard-state-box" role="status">
                Yozilgan kurslar yuklanmoqda…
              </div>
            )}

            {!enrollmentsLoading && enrollmentsError && (
              <div
                className="dashboard-state-box dashboard-state-error"
                role="alert"
              >
                <p>{enrollmentsError}</p>
                <button
                  type="button"
                  className="dashboard-retry-btn"
                  onClick={() => {
                    setEnrollmentsError("");
                    setEnrollmentsLoading(true);
                    setRetryCount((count) => count + 1);
                  }}
                >
                  Qayta urinish
                </button>
              </div>
            )}

            {!enrollmentsLoading && !enrollmentsError && enrollments.length === 0 && (
              <div className="dashboard-state-box">
                <p>Siz hali birorta kursga yozilmagansiz.</p>
                <Link className="btn btn-primary" to="/#courses">
                  Mavjud kurslarni ko‘rish
                </Link>
              </div>
            )}

            {!enrollmentsLoading && !enrollmentsError && enrollments.length > 0 && (
              <div className="dashboard-enrolled-grid">
                {enrollments.map((enrollment) => {
                  const course = enrollment.course;
                  const category = getLocalizedCourseCategory(course);
                  const enrolledDate = enrollment.enrolledAt
                    ? new Date(enrollment.enrolledAt).toLocaleDateString()
                    : "";

                  return (
                    <article className="dashboard-course-card" key={enrollment._id}>
                      <div className="dashboard-course-meta">
                        <span className="dashboard-course-category">
                          {category}
                        </span>
                        {enrolledDate && (
                          <span className="dashboard-course-date">
                            {enrolledDate}
                          </span>
                        )}
                      </div>
                      <h3>{course.title}</h3>
                      <p>{course.description}</p>
                      <Link
                        className="dashboard-course-link"
                        to={`/courses/${encodeURIComponent(course._id)}`}
                      >
                        Kursni ochish
                      </Link>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
