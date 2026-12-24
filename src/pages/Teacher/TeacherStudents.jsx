import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import DashboardSidebar from "../../components/DashboardSidebar.jsx";
import useAuth from "../../context/useAuth.js";
import usePreferences from "../../context/usePreferences.js";
import { formatCourseDate } from "../../utils/course.js";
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

export default function TeacherStudents() {
  const { studentId } = useParams();
  const { request } = useAuth();
  const { language, t } = usePreferences();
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
      setError(requestError.message || t("teacher.studentsLoadFailed"));
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [request, search, courseId, status, pagination.page, pagination.limit, retry, t]);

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
        if (active) setError(requestError.message || t("teacher.studentLoadFailed"));
      });
    return () => {
      active = false;
    };
  }, [request, studentId, t]);

  const totalLabel = useMemo(
    () => `${pagination.total} ${t("teacher.enrolledStudents")}`,
    [pagination.total, t],
  );
  const currentDetail = String(
    detail?.student?._id || detail?.student?.id || "",
  ) === String(studentId || "") ? detail : null;

  return (
    <div className="teacher-page">
      <DashboardSidebar activeItem="students" />
      <main className="teacher-main">
        <div className="teacher-content">
          <header className="teacher-heading">
            <div>
              <span className="teacher-eyebrow">{t("teacher.studentList")}</span>
              <h1>{t("teacher.studentsTitle")}</h1>
              <p>{t("teacher.studentsDescription")}</p>
            </div>
          </header>

          {error && (
            <div className="teacher-state teacher-state-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => setRetry((count) => count + 1)}>{t("shared.retry")}</button>
            </div>
          )}

          {studentId && currentDetail ? (
            <section className="teacher-detail-grid">
              <Link className="teacher-detail-back" to="/teacher/students">
                ← {t("teacher.backToStudents")}
              </Link>
              <article className="teacher-detail-card">
                <span className="teacher-student-avatar">{getInitials(currentDetail.student.name)}</span>
                <h2>{currentDetail.student.name}</h2>
                <p>{currentDetail.student.email}</p>
              </article>
              <div className="teacher-detail-enrollments">
                {currentDetail.enrollments.map((entry) => (
                  <article className="teacher-detail-enrollment" key={entry.id}>
                    <strong>{entry.courseTitle}</strong>
                    <span>
                      {entry.progressPercent}% {t("teacher.progress")} · {entry.status === "completed" ? t("teacher.completed") : t("teacher.inProgress")} ·
                      {" "}{t("teacher.enrolledOn")} {formatCourseDate(entry.enrolledAt, language, { year: "numeric", month: "short", day: "numeric" }) || t("shared.notProvided")}
                    </span>
                  </article>
                ))}
              </div>
            </section>
          ) : studentId ? (
            <section className="teacher-section">
              {error
                ? <p className="teacher-empty-inline">{t("teacher.studentLoadFailed")}</p>
                : <p className="teacher-state" role="status">{t("teacher.studentLoading")}</p>}
              <Link className="teacher-detail-back" to="/teacher/students">
                ← {t("teacher.backToStudents")}
              </Link>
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
                  placeholder={t("teacher.searchStudents")}
                  aria-label={t("teacher.filterStudents")}
                />
                <select
                  value={courseId}
                  onChange={(event) => {
                    setCourseId(event.target.value);
                    setPagination((current) => ({ ...current, page: 1 }));
                  }}
                  aria-label={t("teacher.filterCourse")}
                >
                  <option value="">{t("teacher.allCourses")}</option>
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
                  aria-label={t("teacher.filterStatus")}
                >
                  <option value="">{t("teacher.allStatuses")}</option>
                  <option value="active">{t("teacher.inProgress")}</option>
                  <option value="completed">{t("teacher.completed")}</option>
                </select>
              </div>

              {isLoading ? (
                <p className="teacher-state" role="status">{t("teacher.studentsLoading")}</p>
              ) : students.length === 0 ? (
                <p className="teacher-empty-inline">{t("teacher.noMatchingStudents")}</p>
              ) : (
                <>
                  <table className="teacher-students-table">
                    <thead>
                      <tr>
                        <th>{t("teacher.student")}</th>
                        <th>{t("teacher.course")}</th>
                        <th>{t("teacher.enrolledDate")}</th>
                        <th>{t("teacher.progress")}</th>
                        <th>{t("teacher.status")}</th>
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
                          <td>{formatCourseDate(student.enrolledAt, language, { year: "numeric", month: "short", day: "numeric" }) || t("shared.notProvided")}</td>
                          <td>
                            <div className="teacher-progress-track" title={`${student.progressPercent}%`}>
                              <span style={{ width: `${student.progressPercent}%` }} />
                            </div>
                          </td>
                          <td>{student.status === "completed" ? t("teacher.completed") : t("teacher.active")}</td>
                          <td>
                            <Link to={`/teacher/students/${student.studentId}`}>{t("teacher.open")}</Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <caption className="sr-only">{totalLabel}</caption>
                  </table>

                  <div className="teacher-students-cards">
                    {students.map((student) => (
                      <article key={`card-${student.enrollmentId}`} className="teacher-student-card">
                        <div className="teacher-student-card-top">
                          <div className="teacher-student-name">
                            <span className="teacher-student-avatar">{getInitials(student.name)}</span>
                            <span>
                              <strong>{student.name}</strong>
                              <small>{student.email}</small>
                            </span>
                          </div>
                          <span className="teacher-student-card-status">
                            {student.status === "completed" ? t("teacher.completed") : t("teacher.active")}
                          </span>
                        </div>
                        <p className="teacher-student-card-course">{student.courseTitle}</p>
                        <div className="teacher-progress-track" title={`${student.progressPercent}%`}>
                          <span style={{ width: `${student.progressPercent}%` }} />
                        </div>
                        <div className="teacher-student-card-foot">
                          <small>
                            {formatCourseDate(student.enrolledAt, language, { year: "numeric", month: "short", day: "numeric" }) || t("shared.notProvided")}
                          </small>
                          <Link to={`/teacher/students/${student.studentId}`}>{t("teacher.open")}</Link>
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              )}
              {pagination.total > 0 && !isLoading && (
                <nav className="teacher-pagination" aria-label={t("teacher.studentPages")}>
                  <span>
                    {pagination.page} / {pagination.totalPages} · {t("teacher.totalEntries")} {pagination.total}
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
                      {t("teacher.previous")}
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPagination((current) => ({
                        ...current,
                        page: current.page + 1,
                      }))}
                    >
                      {t("teacher.next")}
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
