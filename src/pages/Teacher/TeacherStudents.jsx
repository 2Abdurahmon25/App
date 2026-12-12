import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import DashboardSidebar from "../../components/DashboardSidebar.jsx";
import useAuth from "../../context/useAuth.js";
import {
  getTeacherStudent,
  getTeacherStudents,
  getTeacherCourses,
} from "../../api/teacher.js";
import "./Teacher.css";

function getInitials(name) {
  return String(name || "").trim().split(/\s+/).slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase()).join("") || "T";
}

function formatDate(value) {
  if (!value) return "Ma’lumot yo‘q";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Ma’lumot yo‘q"
    : date.toLocaleDateString("uz-UZ", { year: "numeric", month: "short", day: "numeric" });
}

export default function TeacherStudents() {
  const { studentId } = useParams();
  const { request } = useAuth();
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [detail, setDetail] = useState(null);
  const [search, setSearch] = useState("");
  const [courseId, setCourseId] = useState("");
  const [status, setStatus] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      getTeacherStudents(request, {
        search,
        course: courseId,
        status,
        page: pagination.page,
        limit: pagination.limit,
      }),
      getTeacherCourses(request),
    ]).then(([studentData, courseData]) => {
      if (!active) return;
      setStudents(studentData.students || []);
      setPagination(studentData.pagination || {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 1,
      });
      setCourses(courseData.courses || []);
      setError("");
      setIsLoading(false);
    }).catch((requestError) => {
      if (!active) return;
      setError(requestError.message || "Talabalar ro‘yxatini yuklab bo‘lmadi.");
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [request, search, courseId, status, pagination.page, pagination.limit, retry]);

  useEffect(() => {
    if (!studentId) {
      return undefined;
    }
    let active = true;
    getTeacherStudent(request, studentId)
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Talaba ma’lumotini yuklab bo‘lmadi.");
      });
    return () => {
      active = false;
    };
  }, [request, studentId]);

  const totalLabel = useMemo(
    () => `${pagination.total} ta talaba`,
    [pagination.total],
  );

  return (
    <div className="teacher-page">
      <DashboardSidebar activeItem="students" />
      <main className="teacher-main">
        <div className="teacher-content">
          <header className="teacher-heading">
            <div>
              <span className="teacher-eyebrow">TALABALAR</span>
              <h1>Talabalar boshqaruvi</h1>
              <p>Sizga tegishli kurslarga yozilgan talabalar.</p>
            </div>
          </header>

          {error && (
            <div className="teacher-state teacher-state-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => setRetry((count) => count + 1)}>Qayta urinish</button>
            </div>
          )}

          {studentId && detail ? (
            <section className="teacher-detail-grid">
              <article className="teacher-detail-card">
                <span className="teacher-student-avatar">{getInitials(detail.student.name)}</span>
                <h2>{detail.student.name}</h2>
                <p>{detail.student.email}</p>
              </article>
              <div className="teacher-detail-enrollments">
                {detail.enrollments.map((entry) => (
                  <article className="teacher-detail-enrollment" key={entry.id}>
                    <strong>{entry.courseTitle}</strong>
                    <span>
                      {entry.progressPercent}% progress · {entry.status === "completed" ? "Yakunlangan" : "Davom etmoqda"} ·
                      {" "}Yo‘zilgan: {formatDate(entry.enrolledAt)}
                    </span>
                  </article>
                ))}
              </div>
            </section>
          ) : (
            <section className="teacher-section">
              <div className="teacher-table-controls">
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPagination((current) => ({ ...current, page: 1 }));
                  }}
                  placeholder="Ism yoki elektron pochta..."
                  aria-label="Talabalarni qidirish"
                />
                <select
                  value={courseId}
                  onChange={(event) => {
                    setCourseId(event.target.value);
                    setPagination((current) => ({ ...current, page: 1 }));
                  }}
                  aria-label="Kurs bo‘yicha filtrlash"
                >
                  <option value="">Barcha kurslar</option>
                  {courses.map((course) => (
                    <option value={course._id} key={course._id}>{course.title}</option>
                  ))}
                </select>
                <select
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setPagination((current) => ({ ...current, page: 1 }));
                  }}
                  aria-label="Holat bo‘yicha filtrlash"
                >
                  <option value="">Barcha holatlar</option>
                  <option value="active">Davom etmoqda</option>
                  <option value="completed">Yakunlangan</option>
                </select>
              </div>

              {isLoading ? (
                <p className="teacher-state" role="status">Talabalar yuklanmoqda...</p>
              ) : students.length === 0 ? (
                <p className="teacher-empty-inline">Mos talabalar topilmadi.</p>
              ) : (
                <table className="teacher-students-table">
                  <thead>
                    <tr>
                      <th>Talaba</th>
                      <th>Kurs</th>
                      <th>Yozilgan sana</th>
                      <th>Progress</th>
                      <th>Holat</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((student) => (
                      <tr key={student.enrollmentId}>
                        <td>
                          <div className="teacher-student-name">
                            <span className="teacher-student-avatar">{getInitials(student.name)}</span>
                            <span>
                              <strong>{student.name}</strong>
                              <small>{student.email}</small>
                            </span>
                          </div>
                        </td>
                        <td>{student.courseTitle}</td>
                        <td>{formatDate(student.enrolledAt)}</td>
                        <td>
                          <div className="teacher-progress-track" title={`${student.progressPercent}%`}>
                            <span style={{ width: `${student.progressPercent}%` }} />
                          </div>
                        </td>
                        <td>{student.status === "completed" ? "Yakunlangan" : "Faol"}</td>
                        <td>
                          <Link to={`/teacher/students/${student.studentId}`}>Ochish</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <caption className="sr-only">{totalLabel}</caption>
                </table>
              )}
              {pagination.total > 0 && !isLoading && (
                <nav className="teacher-pagination" aria-label="Talabalar ro‘yxati sahifalari">
                  <span>
                    {pagination.page} / {pagination.totalPages}-sahifa · Jami {pagination.total} ta yozuv
                  </span>
                  <div>
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() => setPagination((current) => ({
                        ...current,
                        page: current.page - 1,
                      }))}
                    >
                      Oldingi
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPagination((current) => ({
                        ...current,
                        page: current.page + 1,
                      }))}
                    >
                      Keyingi
                    </button>
                  </div>
                </nav>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
