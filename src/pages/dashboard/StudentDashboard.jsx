import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import CourseCard from "../../components/CourseCard.jsx";
import { getCourses } from "../../api/courses.js";
import { getMyEnrollments } from "../../api/enrollments.js";
import {
  flattenCourseLessons,
  getEnrollmentProgress,
} from "../../utils/course.js";

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("uz-UZ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function StudentDashboard({ request }) {
  const [enrollments, setEnrollments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([
      getMyEnrollments(request),
      getCourses().catch(() => []),
    ])
      .then(([myEnrollments, allCourses]) => {
        if (active) {
          setEnrollments(myEnrollments);
          setCourses(allCourses);
          setIsLoading(false);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || "Ma’lumotlarni yuklab bo‘lmadi.");
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [request, retryCount]);

  const stats = useMemo(() => {
    const totalCourses = enrollments.length;
    let completedLessons = 0;
    let totalLessons = 0;

    enrollments.forEach((enrollment) => {
      const progress = getEnrollmentProgress(enrollment, enrollment.course);
      completedLessons += progress.completedLessons;
      totalLessons += progress.totalLessons;
    });

    return {
      totalCourses,
      completedLessons,
      totalLessons,
      percent:
        totalLessons === 0
          ? 0
          : Math.round((completedLessons / totalLessons) * 100),
    };
  }, [enrollments]);

  const continueEnrollment = useMemo(() => {
    if (enrollments.length === 0) return null;

    return [...enrollments].sort((a, b) => {
      const aTime = new Date(a.lastAccessedAt || a.enrolledAt || 0).getTime();
      const bTime = new Date(b.lastAccessedAt || b.enrolledAt || 0).getTime();
      return bTime - aTime;
    })[0];
  }, [enrollments]);

  const continueLesson = useMemo(() => {
    if (!continueEnrollment?.course) return null;
    const lessons = flattenCourseLessons(continueEnrollment.course);
    return (
      lessons.find(
        (lesson) =>
          String(lesson._id) === String(continueEnrollment.lastLessonId),
      ) || lessons[0] || null
    );
  }, [continueEnrollment]);

  const enrolledCourseIds = useMemo(
    () =>
      new Set(
        enrollments
          .map((enrollment) => enrollment.course?._id)
          .filter(Boolean)
          .map(String),
      ),
    [enrollments],
  );

  const recommended = useMemo(
    () =>
      courses
        .filter((course) => !enrolledCourseIds.has(String(course._id)))
        .slice(0, 3),
    [courses, enrolledCourseIds],
  );

  if (isLoading) {
    return (
      <div className="dashboard-skeleton-grid" role="status">
        {[0, 1, 2].map((item) => (
          <div className="skeleton-card" key={item}>
            <div className="skeleton skeleton-line" style={{ width: "40%" }} />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line" />
            <span className="sr-only">Ma’lumotlar yuklanmoqda…</span>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-box state-box-error" role="alert">
        <h2>Ma’lumotlarni yuklab bo‘lmadi</h2>
        <p>{error}</p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setIsLoading(true);
            setError("");
            setRetryCount((count) => count + 1);
          }}
        >
          Qayta urinish
        </button>
      </div>
    );
  }

  return (
    <div className="student-dashboard">
      <section className="dashboard-stats" aria-label="O‘qish statistikasi">
        <div className="dashboard-stat-card">
          <span className="dashboard-stat-label">Yozilgan kurslar</span>
          <strong>{stats.totalCourses}</strong>
          <span className="dashboard-stat-note">
            {stats.totalCourses > 0
              ? "Kabinetda saqlanadi"
              : "Hali kurs tanlanmagan"}
          </span>
        </div>
        <div className="dashboard-stat-card">
          <span className="dashboard-stat-label">Tugatilgan darslar</span>
          <strong>{stats.completedLessons}</strong>
          <span className="dashboard-stat-note">
            Jami {stats.totalLessons} ta darsdan
          </span>
        </div>
        <div className="dashboard-stat-card">
          <span className="dashboard-stat-label">Umumiy jarayon</span>
          <strong>{stats.percent}%</strong>
          <div
            className="progress-track dashboard-stat-progress"
            role="progressbar"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={stats.percent}
          >
            <div
              className="progress-fill"
              style={{ width: `${stats.percent}%` }}
            />
          </div>
        </div>
        <div className="dashboard-stat-card">
          <span className="dashboard-stat-label">Oxirgi faollik</span>
          <strong className="dashboard-stat-date">
            {continueEnrollment?.lastAccessedAt
              ? formatDate(continueEnrollment.lastAccessedAt)
              : continueEnrollment?.enrolledAt
                ? formatDate(continueEnrollment.enrolledAt)
                : "—"}
          </strong>
          <span className="dashboard-stat-note">
            {continueEnrollment?.lastAccessedAt
              ? "Dars ochilgan sana"
              : "Kursga yozilgan sana"}
          </span>
        </div>
      </section>

      {enrollments.length === 0 ? (
        <div className="state-box dashboard-empty">
          <h2>Hali birorta kursga yozilmagansiz</h2>
          <p>
            Katalogdan qiziqarli yo‘nalishni tanlang va bepul o‘qishni
            boshlang. Yozilgan kurslar shu kabinetda paydo bo‘ladi.
          </p>
          <Link className="btn btn-primary" to="/#courses">
            Kurslarni ko‘rish
          </Link>
        </div>
      ) : (
        <>
          <section className="dashboard-continue" aria-labelledby="continue-title">
            <div className="dashboard-continue-copy">
              <p className="eyebrow">Davom ettirish</p>
              <h2 id="continue-title">{continueEnrollment.course.title}</h2>
              <p>
                {continueLesson
                  ? `Keyingi qadam: ${continueLesson.title}`
                  : "O‘quv reja tayyorlanmoqda."}
              </p>
              {continueLesson && (
                <Link
                  className="btn btn-primary"
                  to={`/learn/${encodeURIComponent(continueEnrollment.course._id)}/${encodeURIComponent(continueLesson._id)}`}
                >
                  O‘qishni davom ettirish
                </Link>
              )}
            </div>
            <div className="dashboard-continue-progress">
              {(() => {
                const progress = getEnrollmentProgress(
                  continueEnrollment,
                  continueEnrollment.course,
                );
                return (
                  <>
                    <span className="dashboard-continue-percent">
                      {progress.percent}%
                    </span>
                    <div
                      className="progress-track"
                      role="progressbar"
                      aria-valuemin="0"
                      aria-valuemax="100"
                      aria-valuenow={progress.percent}
                    >
                      <div
                        className="progress-fill"
                        style={{ width: `${progress.percent}%` }}
                      />
                    </div>
                    <span>
                      {progress.completedLessons} / {progress.totalLessons} dars
                      tugatilgan
                    </span>
                  </>
                );
              })()}
            </div>
          </section>

          <section aria-labelledby="my-courses-title">
            <div className="dashboard-section-header">
              <h2 id="my-courses-title">Mening kurslarim</h2>
              <span className="dashboard-enrollment-count">
                {enrollments.length} ta kurs
              </span>
            </div>
            <div className="dashboard-enrolled-grid">
              {enrollments.map((enrollment) => {
                const course = enrollment.course;
                const progress = getEnrollmentProgress(enrollment, course);
                return (
                  <CourseCard
                    key={enrollment._id}
                    course={course}
                    progress={progress}
                    footerLabel="Kursni ochish"
                  />
                );
              })}
            </div>
          </section>
        </>
      )}

      {recommended.length > 0 && (
        <section aria-labelledby="recommended-title">
          <div className="dashboard-section-header">
            <h2 id="recommended-title">Siz uchun boshqa kurslar</h2>
            <Link className="inline-link dashboard-header-link" to="/#courses">
              Barchasi
            </Link>
          </div>
          <div className="dashboard-recommended-grid">
            {recommended.map((course) => (
              <CourseCard key={course._id} course={course} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
