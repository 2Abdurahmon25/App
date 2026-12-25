import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import {
  getAdminCourses,
  getAdminDashboard,
  getAdminTeachers,
  getAdminUsers,
  updateAdminCourseStatus,
  updateAdminUserRole,
} from "../api/admin.js";
import { formatCourseDate } from "../utils/course.js";
import "./AdminWorkspace.css";

const pageSize = 20;
const tabs = [
  { id: "overview", label: "admin.overview" },
  { id: "users", label: "admin.users" },
  { id: "teachers", label: "admin.teachers" },
  { id: "courses", label: "admin.courses" },
];

const emptyPagination = { page: 1, limit: pageSize, total: 0, totalPages: 1 };

export default function AdminWorkspace() {
  const { request, user: currentUser } = useAuth();
  const { language, t } = usePreferences();
  const [activeTab, setActiveTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isListLoading, setIsListLoading] = useState(false);
  const [statsError, setStatsError] = useState("");
  const [listError, setListError] = useState("");
  const [actionError, setActionError] = useState("");
  const [updatingRecordId, setUpdatingRecordId] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    getAdminDashboard(request)
      .then((result) => {
        if (active) {
          setStats(result.stats);
          setStatsError("");
        }
      })
      .catch((requestError) => {
        if (active) setStatsError(requestError.message || t("admin.statsFailed"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [request, retry, t]);

  useEffect(() => {
    if (activeTab === "overview") return undefined;
    let active = true;
    const params = { search, page: pagination.page, limit: pageSize };
    const loadRecords = activeTab === "users"
      ? getAdminUsers(request, { ...params, role })
      : activeTab === "teachers"
        ? getAdminTeachers(request, params)
        : getAdminCourses(request, { ...params, status });

    loadRecords.then((result) => {
      if (!active) return;
      const entries = result.users || result.teachers || result.courses || [];
      setRecords(entries);
      setPagination(result.pagination || emptyPagination);
      setListError("");
    }).catch((requestError) => {
      if (active) setListError(requestError.message || t("admin.listFailed"));
    }).finally(() => {
      if (active) setIsListLoading(false);
    });

    return () => {
      active = false;
    };
  }, [activeTab, request, search, role, status, pagination.page, retry, t]);

  function chooseTab(tab) {
    setIsListLoading(tab !== "overview");
    setActiveTab(tab);
    setPagination(emptyPagination);
    setSearch("");
    setRole("all");
    setStatus("all");
  }

  function updateSearch(value) {
    setIsListLoading(true);
    setSearch(value);
    setPagination(emptyPagination);
  }

  function updateFilter(setFilter, value) {
    setIsListLoading(true);
    setFilter(value);
    setPagination(emptyPagination);
  }

  function retryRequests() {
    setIsLoading(true);
    setIsListLoading(activeTab !== "overview");
    setRetry((count) => count + 1);
  }

  async function changeUserRole(targetUser, nextRole) {
    setUpdatingRecordId(`user:${targetUser._id}`);
    setActionError("");
    try {
      const result = await updateAdminUserRole(request, targetUser._id, nextRole);
      setRecords((current) => current.map((record) => (
        String(record._id) === String(targetUser._id)
          ? { ...record, role: result.user.role }
          : record
      )));
      setIsLoading(true);
      setIsListLoading(true);
      setRetry((count) => count + 1);
    } catch (requestError) {
      setActionError(requestError.message || t("admin.roleUpdateFailed"));
    } finally {
      setUpdatingRecordId("");
    }
  }

  async function changeCourseStatus(course, nextStatus) {
    setUpdatingRecordId(`course:${course._id}`);
    setActionError("");
    try {
      const result = await updateAdminCourseStatus(request, course._id, nextStatus);
      setRecords((current) => current.map((record) => (
        String(record._id) === String(course._id)
          ? { ...record, status: result.course.status }
          : record
      )));
      setIsLoading(true);
      setIsListLoading(true);
      setRetry((count) => count + 1);
    } catch (requestError) {
      setActionError(requestError.message || t("admin.courseUpdateFailed"));
    } finally {
      setUpdatingRecordId("");
    }
  }

  const statCards = stats ? [
    { label: t("admin.totalUsers"), value: stats.totalUsers, targetTab: "users", targetRole: "all" },
    { label: t("teacher.students"), value: stats.totalStudents, targetTab: "users", targetRole: "student" },
    { label: t("admin.teachers"), value: stats.totalTeachers, targetTab: "teachers" },
    { label: t("teacher.totalCourses"), value: stats.totalCourses, targetTab: "courses", targetStatus: "all" },
    { label: t("teacher.published"), value: stats.publishedCourses, targetTab: "courses", targetStatus: "published" },
    { label: t("teacher.drafts"), value: stats.draftCourses, targetTab: "courses", targetStatus: "draft" },
    { label: t("teacher.totalEnrollments"), value: stats.totalEnrollments, targetTab: "overview" },
  ] : [];
  const error = statsError || listError;

  return (
    <div className="admin-workspace-page">
      <DashboardSidebar activeItem="admin-overview" />
      <main className="admin-workspace-main">
        <div className="admin-workspace-content">
          <header className="admin-workspace-heading">
            <div>
              <span className="admin-workspace-eyebrow">{t("teacher.adminWorkspace")}</span>
              <h1>{t("admin.title")}</h1>
              <p>{t("admin.platformDescription")}</p>
            </div>
            <Link className="admin-primary-link" to="/manage/courses">{t("admin.manageCourses")} <span aria-hidden="true">→</span></Link>
          </header>

          {error && (
            <div className="admin-workspace-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={retryRequests}>{t("shared.retry")}</button>
            </div>
          )}

          <section className="admin-stat-grid" aria-label={t("admin.platformStats")}>
            {isLoading ? (
              <p className="admin-workspace-state" role="status">{t("admin.statsLoading")}</p>
            ) : statCards.map((card) => (
              <button
                type="button"
                className="admin-stat-card"
                key={card.label}
                onClick={() => {
                  if (card.targetTab && card.targetTab !== "overview") {
                    setIsListLoading(true);
                    setActiveTab(card.targetTab);
                    setPagination(emptyPagination);
                    setSearch("");
                    setRole(card.targetRole || "all");
                    setStatus(card.targetStatus || "all");
                  }
                }}
              >
                <span>{card.label}</span>
                <strong>{card.value}</strong>
              </button>
            ))}
          </section>

          <nav className="admin-workspace-tabs" aria-label={t("teacher.adminTitle")}>
            {tabs.map((tab) => (
              <button
                type="button"
                key={tab.id}
                className={activeTab === tab.id ? "is-active" : ""}
                aria-current={activeTab === tab.id ? "page" : undefined}
                onClick={() => chooseTab(tab.id)}
              >
                {t(tab.label)}
              </button>
            ))}
          </nav>

          {activeTab === "overview" ? (
            <section className="admin-workspace-panel">
              <h2>{t("admin.tools")}</h2>
              <p>{t("admin.toolsDescription")}</p>
              <div className="admin-quick-links">
                <button type="button" onClick={() => chooseTab("users")}>{t("admin.usersList")} <span aria-hidden="true">→</span></button>
                <button type="button" onClick={() => chooseTab("teachers")}>{t("admin.teachersList")} <span aria-hidden="true">→</span></button>
                <button type="button" onClick={() => chooseTab("courses")}>{t("admin.courseReview")} <span aria-hidden="true">→</span></button>
              </div>
            </section>
          ) : (
            <section className="admin-workspace-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>{t(tabs.find((tab) => tab.id === activeTab)?.label || "")}</h2>
                  <p>{pagination.total} {t("admin.entries")}</p>
                </div>
                {activeTab === "courses" && (
                  <Link to="/manage/courses">{t("admin.editCourses")} <span aria-hidden="true">→</span></Link>
                )}
              </div>

              <div className="admin-list-controls">
                <input
                  type="search"
                  value={search}
                  onChange={(event) => updateSearch(event.target.value)}
                  placeholder={activeTab === "courses" ? t("admin.courseSearch") : t("admin.nameSearch")}
                  aria-label={t("admin.searchList")}
                />
                {activeTab === "users" && (
                  <select
                    value={role}
                    onChange={(event) => updateFilter(setRole, event.target.value)}
                    aria-label={t("admin.filterRole")}
                  >
                    <option value="all">{t("admin.filterRoles")}</option>
                    <option value="student">{t("teacher.students")}</option>
                    <option value="teacher">{t("admin.teachers")}</option>
                    <option value="admin">{t("teacher.adminTitle")}</option>
                  </select>
                )}
                {activeTab === "courses" && (
                  <select
                    value={status}
                    onChange={(event) => updateFilter(setStatus, event.target.value)}
                    aria-label={t("admin.filterStatus")}
                  >
                    <option value="all">{t("admin.filterStatuses")}</option>
                    <option value="published">{t("teacher.published")}</option>
                    <option value="draft">{t("teacher.drafts")}</option>
                  </select>
                )}
              </div>

              {actionError && <p className="admin-action-error" role="alert">{actionError}</p>}

              {isListLoading ? (
                <p className="admin-workspace-state" role="status">{t("admin.listLoading")}</p>
              ) : records.length === 0 ? (
                <p className="admin-workspace-empty">{t("admin.noMatchingRecords")}</p>
              ) : (
                <div className="admin-table-scroll">
                  <table className="admin-workspace-table">
                    {activeTab === "users" ? (
                      <>
                        <thead><tr><th>{t("admin.users")}</th><th>{t("admin.filterRole")}</th><th>{t("auth.email")}</th><th>{t("admin.registered")}</th></tr></thead>
                        <tbody>{records.map((user) => (
                          <tr key={user._id}>
                            <td><strong>{user.name}</strong></td>
                            <td>
                              <select
                                className="admin-inline-role"
                                value={user.role === "instructor" ? "teacher" : user.role}
                                aria-label={`${user.name} ${t("admin.userRole")}`}
                                disabled={
                                  user.role === "admin"
                                  || String(user._id) === String(currentUser?.id)
                                  || updatingRecordId === `user:${user._id}`
                                }
                                onChange={(event) => changeUserRole(user, event.target.value)}
                              >
                                <option value="student">{t("teacher.student")}</option>
                                <option value="teacher">{t("admin.teachers")}</option>
                                <option value="admin" disabled>{t("teacher.adminTitle")}</option>
                              </select>
                              {updatingRecordId === `user:${user._id}` && (
                                <small role="status">{t("admin.saveInProgress")}</small>
                              )}
                            </td>
                            <td>{user.email} <small>{user.emailVerified ? t("admin.verified") : t("admin.unverified")}</small></td>
                            <td>{formatCourseDate(user.createdAt, language, { year: "numeric", month: "short", day: "numeric" }) || t("shared.notProvided")}</td>
                          </tr>
                        ))}</tbody>
                      </>
                    ) : activeTab === "teachers" ? (
                      <>
                        <thead><tr><th>{t("admin.teachers")}</th><th>{t("auth.email")}</th><th>{t("admin.courses")}</th><th>{t("admin.registered")}</th></tr></thead>
                        <tbody>{records.map((teacher) => (
                          <tr key={teacher._id}>
                            <td><strong>{teacher.name}</strong><small>{teacher.emailVerified ? t("admin.verifiedAccount") : t("admin.unverifiedAccount")}</small></td>
                            <td>{teacher.email}</td>
                            <td>{teacher.courseCount}</td>
                            <td>{formatCourseDate(teacher.createdAt, language, { year: "numeric", month: "short", day: "numeric" }) || t("shared.notProvided")}</td>
                          </tr>
                        ))}</tbody>
                      </>
                    ) : (
                      <>
                        <thead><tr><th>{t("admin.courses")}</th><th>{t("admin.teachers")}</th><th>{t("courseManagement.status")}</th><th>{t("admin.lastUpdated")}</th><th></th></tr></thead>
                        <tbody>{records.map((course) => (
                          <tr key={course._id}>
                            <td><strong>{course.title}</strong><small>{course.category}</small></td>
                            <td>{course.teacher?.name || t("admin.notSpecifiedTeacher")}</td>
                            <td>
                              <span>{course.status === "published" ? t("teacher.published") : t("teacher.draft")}</span>
                            </td>
                            <td>{formatCourseDate(course.updatedAt, language, { year: "numeric", month: "short", day: "numeric" }) || t("shared.notProvided")}</td>
                            <td>
                              <div className="admin-course-actions">
                                <button
                                  type="button"
                                  disabled={updatingRecordId === `course:${course._id}`}
                                  onClick={() => changeCourseStatus(
                                    course,
                                    course.status === "published" ? "draft" : "published",
                                  )}
                                >
                                  {updatingRecordId === `course:${course._id}`
                                    ? t("admin.saveInProgress")
                                    : course.status === "published" ? t("admin.unpublish") : t("admin.publish")}
                                </button>
                                <Link to="/manage/courses">{t("admin.edit")}</Link>
                              </div>
                            </td>
                          </tr>
                        ))}</tbody>
                      </>
                    )}
                  </table>
                </div>
              )}

              {pagination.total > 0 && (
                <nav className="admin-pagination" aria-label={t("admin.pages")}>
                  <span>{pagination.page} / {pagination.totalPages}</span>
                  <div>
                    <button
                      type="button"
                      disabled={pagination.page <= 1 || isListLoading}
                      onClick={() => {
                        setIsListLoading(true);
                        setPagination((current) => ({ ...current, page: current.page - 1 }));
                      }}
                    >
                      {t("teacher.previous")}
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages || isListLoading}
                      onClick={() => {
                        setIsListLoading(true);
                        setPagination((current) => ({ ...current, page: current.page + 1 }));
                      }}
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
