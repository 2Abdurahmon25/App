import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import Button from "../components/Button.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import {
  deleteAdminCourse,
  deleteAdminUser,
  getAdminActivityLogs,
  getAdminAnalytics,
  getAdminAuditLogs,
  getAdminCourses,
  getAdminDashboard,
  getAdminEnrollments,
  getAdminTeacherApplications,
  getAdminTeachers,
  getAdminUsers,
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  reviewAdminTeacherApplication,
  updateAdminCourseStatus,
  updateAdminUser,
  updateAdminUserRole,
} from "../api/admin.js";
import AdminAnalyticsPanel from "../components/admin/AdminAnalyticsPanel.jsx";
import AdminEnrollmentsPanel from "../components/admin/AdminEnrollmentsPanel.jsx";
import AdminNotificationsPanel from "../components/admin/AdminNotificationsPanel.jsx";
import { formatCourseDate, getLocalizedCourseText } from "../utils/course.js";
import "./AdminWorkspace.css";

const pageSize = 20;
const tabs = [
  { id: "overview", label: "admin.overview" },
  { id: "analytics", label: "sidebar.adminAnalytics" },
  { id: "users", label: "admin.users" },
  { id: "teachers", label: "admin.teachers" },
  { id: "applications", label: "admin.applications" },
  { id: "courses", label: "admin.courses" },
  { id: "enrollments", label: "sidebar.adminEnrollments" },
  { id: "audit", label: "admin.auditLog" },
  { id: "activity", label: "admin.activityLog" },
  { id: "notifications", label: "sidebar.adminNotifications" },
];

const emptyPagination = { page: 1, limit: pageSize, total: 0, totalPages: 1 };

function escapeCsvCell(value) {
  const str = String(value ?? "");
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function downloadCsv(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatAuditAction(action, t) {
  switch (action) {
    case "admin.user_role_updated":
      return t("admin.actionRoleUpdated");
    case "admin.user_updated":
      return t("admin.actionUserUpdated");
    case "admin.user_deleted":
      return t("admin.actionUserDeleted");
    case "admin.course_status_updated":
      return t("admin.actionCourseStatus");
    case "admin.course_deleted":
      return t("admin.actionCourseDeleted");
    case "admin.teacher_application_approved":
      return t("admin.actionAppApproved");
    case "admin.teacher_application_rejected":
      return t("admin.actionAppRejected");
    default:
      return action || "—";
  }
}

function statusCodeTone(code) {
  if (!code) return "neutral";
  if (code >= 500) return "error";
  if (code >= 400) return "warn";
  if (code >= 200 && code < 300) return "success";
  return "neutral";
}

function KpiIcon({ name }) {
  if (name === "users") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (name === "students") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 10 12 5 2 10l10 5 10-5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    );
  }
  if (name === "teachers") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="4" width="20" height="14" rx="2" />
        <path d="M8 21h8M12 18v3" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

export default function AdminWorkspace() {
  const { request, user: currentUser } = useAuth();
  const { language, t } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "overview";
  const [stats, setStats] = useState(null);
  const [recentAuditLogs, setRecentAuditLogs] = useState([]);
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(emptyPagination);

  // Filters
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [applicationStatus, setApplicationStatus] = useState("pending");
  const [auditAction, setAuditAction] = useState("all");
  const [activityEvent, setActivityEvent] = useState("all");
  const [analyticsRange, setAnalyticsRange] = useState("30d");
  const [analyticsData, setAnalyticsData] = useState(null);
  const [enrollmentStatus, setEnrollmentStatus] = useState("all");
  const [enrollmentSort, setEnrollmentSort] = useState("newest");
  const [notificationsUnreadOnly, setNotificationsUnreadOnly] = useState(false);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);

  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isListLoading, setIsListLoading] = useState(false);
  const [statsError, setStatsError] = useState("");
  const [listError, setListError] = useState("");
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");
  const [updatingRecordId, setUpdatingRecordId] = useState("");
  const [reviewNotes, setReviewNotes] = useState({});
  const [pendingRoleChange, setPendingRoleChange] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [editUserForm, setEditUserForm] = useState({ name: "", email: "", role: "student", emailVerified: false });
  const [deletingTarget, setDeletingTarget] = useState(null);
  const [retry, setRetry] = useState(0);
  const toastTimerRef = useRef(null);

  function showToast(message) {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 3800);
  }

  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
  }, []);

  // Debounce search input so typing never spams backend requests.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    getAdminDashboard(request)
      .then((result) => {
        if (!active) return;
        setStats(result.stats);
        setRecentAuditLogs(Array.isArray(result.recentAuditLogs) ? result.recentAuditLogs : []);
        setStatsError("");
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
    const params = { page: pagination.page, limit: pageSize };
    let loader;

    if (activeTab === "users") {
      loader = getAdminUsers(request, { ...params, search: debouncedSearch, role });
    } else if (activeTab === "teachers") {
      loader = getAdminTeachers(request, { ...params, search: debouncedSearch });
    } else if (activeTab === "applications") {
      loader = getAdminTeacherApplications(request, {
        ...params,
        ...(applicationStatus !== "all" ? { status: applicationStatus } : {}),
      });
    } else if (activeTab === "analytics") {
      loader = getAdminAnalytics(request, analyticsRange);
    } else if (activeTab === "enrollments") {
      loader = getAdminEnrollments(request, {
        ...params,
        search: debouncedSearch,
        status: enrollmentStatus,
        sort: enrollmentSort,
      });
    } else if (activeTab === "notifications") {
      loader = getMyNotifications(request, {
        ...params,
        unreadOnly: notificationsUnreadOnly ? "true" : undefined,
      });
    } else if (activeTab === "courses") {
      loader = getAdminCourses(request, { ...params, search: debouncedSearch, status });
    } else if (activeTab === "audit") {
      loader = getAdminAuditLogs(request, {
        ...params,
        ...(auditAction !== "all" ? { action: auditAction } : {}),
      });
    } else {
      loader = getAdminActivityLogs(request, {
        ...params,
        ...(activityEvent !== "all" ? { eventType: activityEvent } : {}),
      });
    }

    loader
      .then((result) => {
        if (!active) return;
        if (activeTab === "analytics") {
          setAnalyticsData(result);
          setListError("");
          return;
        }
        if (typeof result.unreadCount === "number") {
          setUnreadNotificationsCount(result.unreadCount);
        }
        const entries =
          result.users
          || result.teachers
          || result.applications
          || result.courses
          || result.enrollments
          || result.notifications
          || result.logs
          || result.activities
          || [];
        setRecords(entries);
        setPagination(result.pagination || emptyPagination);
        setListError("");
      })
      .catch((requestError) => {
        if (active) setListError(requestError.message || t("admin.listFailed"));
      })
      .finally(() => {
        if (active) setIsListLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    activeTab,
    request,
    debouncedSearch,
    role,
    status,
    applicationStatus,
    auditAction,
    activityEvent,
    pagination.page,
    retry,
    t,
  ]);

  function chooseTab(tab, options = {}) {
    setIsListLoading(tab !== "overview");
    if (tab === "overview") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab }, { replace: true });
    }
    setPagination(emptyPagination);
    setSearchInput("");
    setDebouncedSearch("");
    setListError("");
    setActionError("");
    setRole(options.role ?? "all");
    setStatus(options.status ?? "all");
    setApplicationStatus(options.applicationStatus ?? "pending");
    setAuditAction(options.auditAction ?? "all");
    setActivityEvent(options.activityEvent ?? "all");
  }

  function updateSearch(value) {
    setIsListLoading(true);
    setSearchInput(value);
    setPagination((current) => ({ ...current, page: 1 }));
  }

  function updateFilter(setter, value) {
    setIsListLoading(true);
    setter(value);
    setPagination((current) => ({ ...current, page: 1 }));
  }

  function clearFilters() {
    setIsListLoading(true);
    setSearchInput("");
    setDebouncedSearch("");
    setRole("all");
    setStatus("all");
    setApplicationStatus("all");
    setAuditAction("all");
    setActivityEvent("all");
    setPagination((current) => ({ ...current, page: 1 }));
  }

  function retryRequests() {
    setIsLoading(true);
    setIsListLoading(activeTab !== "overview");
    setStatsError("");
    setListError("");
    setRetry((count) => count + 1);
  }

  async function confirmRoleChange() {
    if (!pendingRoleChange) return;
    const { user: targetUser, nextRole } = pendingRoleChange;
    setPendingRoleChange(null);
    setUpdatingRecordId(`user:${targetUser._id}`);
    setActionError("");
    try {
      const result = await updateAdminUserRole(request, targetUser._id, nextRole);
      setRecords((current) => current.map((record) => (
        String(record._id) === String(targetUser._id)
          ? { ...record, role: result.user.role }
          : record
      )));
      showToast(t("admin.roleUpdatedToast"));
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
      showToast(nextStatus === "published" ? t("admin.coursePublishedToast") : t("admin.courseDraftedToast"));
      setIsLoading(true);
      setIsListLoading(true);
      setRetry((count) => count + 1);
    } catch (requestError) {
      setActionError(requestError.message || t("admin.courseUpdateFailed"));
    } finally {
      setUpdatingRecordId("");
    }
  }

  function openEditUser(user) {
    setActionError("");
    setEditingUser(user);
    setEditUserForm({
      name: user.name || "",
      email: user.email || "",
      role: user.role === "instructor" ? "teacher" : user.role,
      emailVerified: Boolean(user.emailVerified),
    });
  }

  async function saveEditedUser(event) {
    event.preventDefault();
    if (!editingUser) return;
    const isSelf = String(editingUser._id) === String(currentUser?.id);
    setUpdatingRecordId(`user:${editingUser._id}`);
    setActionError("");
    try {
      const payload = {
        name: editUserForm.name.trim(),
        email: editUserForm.email.trim(),
        emailVerified: Boolean(editUserForm.emailVerified),
        ...(!isSelf && editingUser.role !== "admin" ? { role: editUserForm.role } : {}),
      };
      const result = await updateAdminUser(request, editingUser._id, payload);
      setRecords((current) => current.map((record) => (
        String(record._id) === String(editingUser._id)
          ? { ...record, ...result.user }
          : record
      )));
      setEditingUser(null);
      showToast(t("admin.userUpdatedToast"));
      setIsLoading(true);
      setRetry((count) => count + 1);
    } catch (requestError) {
      setActionError(requestError.message || t("admin.userUpdateFailed"));
    } finally {
      setUpdatingRecordId("");
    }
  }

  async function confirmDelete() {
    if (!deletingTarget) return;
    const { type, record } = deletingTarget;
    setDeletingTarget(null);
    setUpdatingRecordId(`${type}:${record._id}`);
    setActionError("");
    try {
      if (type === "user") {
        await deleteAdminUser(request, record._id);
        showToast(t("admin.userDeletedToast"));
      } else {
        await deleteAdminCourse(request, record._id);
        showToast(t("admin.courseDeletedToast"));
      }
      setRecords((current) => current.filter((item) => String(item._id) !== String(record._id)));
      setIsLoading(true);
      setIsListLoading(true);
      setRetry((count) => count + 1);
    } catch (requestError) {
      setActionError(
        requestError.message || t(type === "user" ? "admin.userDeleteFailed" : "admin.courseDeleteFailed"),
      );
    } finally {
      setUpdatingRecordId("");
    }
  }

  async function reviewApplication(application, decision) {
    const appId = application.id || application._id;
    setUpdatingRecordId(`app:${appId}`);
    setActionError("");
    try {
      const note = (reviewNotes[appId] || "").trim();
      await reviewAdminTeacherApplication(request, appId, decision, note);
      setReviewNotes((prev) => {
        const next = { ...prev };
        delete next[appId];
        return next;
      });
      showToast(decision === "approved" ? t("admin.applicationApproved") : t("admin.applicationRejected"));
      setIsLoading(true);
      setIsListLoading(true);
      setRetry((count) => count + 1);
    } catch (requestError) {
      setActionError(requestError.message || t("admin.applicationReviewFailed"));
    } finally {
      setUpdatingRecordId("");
    }
  }

  function exportCurrentTable() {
    if (records.length === 0) return;
    if (activeTab === "users") {
      downloadCsv(
        "academia-users.csv",
        ["Name", "Email", "Role", "Verified", "Registered"],
        records.map((u) => [u.name, u.email, u.role, u.emailVerified ? "yes" : "no", u.createdAt || ""]),
      );
    } else if (activeTab === "teachers") {
      downloadCsv(
        "academia-teachers.csv",
        ["Name", "Email", "Courses", "Verified", "Registered"],
        records.map((u) => [u.name, u.email, u.courseCount ?? 0, u.emailVerified ? "yes" : "no", u.createdAt || ""]),
      );
    } else if (activeTab === "analytics") {
      loader = getAdminAnalytics(request, analyticsRange);
    } else if (activeTab === "enrollments") {
      loader = getAdminEnrollments(request, {
        ...params,
        search: debouncedSearch,
        status: enrollmentStatus,
        sort: enrollmentSort,
      });
    } else if (activeTab === "notifications") {
      loader = getMyNotifications(request, {
        ...params,
        unreadOnly: notificationsUnreadOnly ? "true" : undefined,
      });
    } else if (activeTab === "courses") {
      downloadCsv(
        "academia-courses.csv",
        ["Title", "Category", "Teacher", "Status", "Enrollments", "Updated"],
        records.map((c) => [c.title, c.category, c.teacher?.name || "", c.status, c.enrollmentCount ?? 0, c.updatedAt || ""]),
      );
    } else {
      return;
    }
    showToast(t("admin.exportedToast"));
  }

  const ratios = useMemo(() => {
    const totalUsers = stats?.totalUsers || 0;
    const totalCourses = stats?.totalCourses || 0;
    return {
      verifiedPct: totalUsers ? Math.round(((stats?.verifiedUsers ?? 0) / totalUsers) * 100) : 0,
      publishedPct: totalCourses ? Math.round(((stats?.publishedCourses ?? 0) / totalCourses) * 100) : 0,
      teacherPct: totalUsers ? Math.round(((stats?.totalTeachers ?? 0) / totalUsers) * 100) : 0,
    };
  }, [stats]);

  const primaryKpis = stats ? [
    { icon: "users", label: t("admin.totalUsers"), value: stats.totalUsers, tab: "users", options: { role: "all" } },
    { icon: "students", label: t("teacher.students"), value: stats.totalStudents, tab: "users", options: { role: "student" } },
    { icon: "teachers", label: t("admin.teachers"), value: stats.totalTeachers, tab: "teachers" },
    { icon: "courses", label: t("teacher.published"), value: stats.publishedCourses, tab: "courses", options: { status: "published" } },
  ] : [];

  const secondaryStats = stats ? [
    { label: t("teacher.drafts"), value: stats.draftCourses, tab: "courses", options: { status: "draft" } },
    { label: t("teacher.totalEnrollments"), value: stats.totalEnrollments, tab: "courses", options: { status: "all" } },
    { label: t("admin.pendingApplications"), value: stats.pendingApplications ?? 0, tab: "applications", options: { applicationStatus: "pending" }, highlight: (stats.pendingApplications ?? 0) > 0 },
    { label: t("admin.verifiedRate"), value: `${ratios.verifiedPct}%`, tab: "users", options: { role: "all" } },
  ] : [];

  const hasActiveFilters =
    Boolean(searchInput.trim())
    || (activeTab === "users" && role !== "all")
    || (activeTab === "courses" && status !== "all")
    || (activeTab === "applications" && applicationStatus !== "all")
    || (activeTab === "audit" && auditAction !== "all")
    || (activeTab === "activity" && activityEvent !== "all");

  const error = statsError || listError;

  return (
    <div className="admin-workspace-page">
      <DashboardSidebar
        activeItem="admin-overview"
        adminBadges={{
          pendingApplications: stats?.pendingApplications ?? 0,
          unreadNotifications: stats?.unreadNotifications ?? 0,
        }}
      />
      <main className="admin-workspace-main">
        <div className="admin-workspace-content">
          <header className="admin-workspace-heading">
            <div>
              <span className="admin-workspace-eyebrow">{t("teacher.adminWorkspace")}</span>
              <h1>{t("admin.title")}</h1>
              <p>{t("admin.platformDescription")}</p>
            </div>
            <div className="admin-heading-actions">
              <button
                type="button"
                className="admin-secondary-btn"
                onClick={retryRequests}
                disabled={isLoading || isListLoading}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
                  <path d="M21 3v5h-5" />
                </svg>
                <span>{t("admin.refresh")}</span>
              </button>
              <Link className="admin-primary-link" to="/manage/courses">
                {t("admin.manageCourses")} <span aria-hidden="true">→</span>
              </Link>
            </div>
          </header>

          {toast && (
            <div className="admin-toast" role="status">
              <span aria-hidden="true">✓</span>
              <span>{toast}</span>
            </div>
          )}

          {error && (
            <div className="admin-workspace-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={retryRequests}>{t("shared.retry")}</button>
            </div>
          )}

          {/* Balanced 4-card primary KPI row */}
          <section className="admin-stat-grid" aria-label={t("admin.platformStats")}>
            {isLoading && !stats ? (
              <p className="admin-workspace-state admin-stat-loading" role="status">{t("admin.statsLoading")}</p>
            ) : primaryKpis.map((card) => (
              <button
                type="button"
                className="admin-stat-card"
                key={card.label}
                onClick={() => chooseTab(card.tab, card.options)}
              >
                <div className="admin-stat-top">
                  <span className="admin-stat-label">{card.label}</span>
                  <span className="admin-stat-icon" aria-hidden="true">
                    <KpiIcon name={card.icon} />
                  </span>
                </div>
                <strong className="admin-stat-value">{Number(card.value ?? 0).toLocaleString()}</strong>
              </button>
            ))}
          </section>

          {/* Compact secondary metric strip to remove grid clutter */}
          {stats && (
            <div className="admin-metric-strip">
              {secondaryStats.map((item) => (
                <button
                  type="button"
                  key={item.label}
                  className={`admin-metric-pill${item.highlight ? " is-highlighted" : ""}`}
                  onClick={() => chooseTab(item.tab, item.options)}
                >
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </button>
              ))}
            </div>
          )}

          <nav className="admin-workspace-tabs" aria-label={t("teacher.adminTitle")}>
            {tabs.map((tab) => {
              const badgeCount = tab.id === "applications" ? (stats?.pendingApplications ?? 0) : 0;
              return (
                <button
                  type="button"
                  key={tab.id}
                  className={activeTab === tab.id ? "is-active" : ""}
                  aria-current={activeTab === tab.id ? "page" : undefined}
                  onClick={() => chooseTab(tab.id)}
                >
                  <span>{t(tab.label)}</span>
                  {badgeCount > 0 && <span className="admin-tab-badge">{badgeCount}</span>}
                </button>
              );
            })}
          </nav>

          {activeTab === "notifications" ? (
            <AdminNotificationsPanel
              notifications={records}
              unreadCount={unreadNotificationsCount}
              unreadOnly={notificationsUnreadOnly}
              onToggleUnreadOnly={(val) => {
                setNotificationsUnreadOnly(val);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              onMarkRead={async (id) => {
                await markNotificationRead(request, id);
                setRecords((prev) => prev.map((n) => ((n._id || n.id) === id ? { ...n, read: true } : n)));
                setUnreadNotificationsCount((c) => Math.max(0, c - 1));
              }}
              onMarkAllRead={async () => {
                await markAllNotificationsRead(request);
                setRecords((prev) => prev.map((n) => ({ ...n, read: true })));
                setUnreadNotificationsCount(0);
              }}
              isLoading={isListLoading}
              error={listError}
              onRetry={() => setRetry((c) => c + 1)}
              formatDate={(value) => formatCourseDate(value, language)}
              t={t}
            />
          ) : activeTab === "analytics" ? (
            <AdminAnalyticsPanel
              analytics={analyticsData}
              range={analyticsRange}
              onRangeChange={setAnalyticsRange}
              isLoading={isListLoading}
              error={listError}
              onRetry={() => setRetry((c) => c + 1)}
              t={t}
              getCourseTitle={(course) => getLocalizedCourseText(course, language, "title", course?.title || "—")}
            />
          ) : activeTab === "overview" ? (
            <div className="admin-overview-grid">
              <section className="admin-workspace-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>{t("admin.distributionTitle")}</h2>
                    <p>{t("admin.distributionSubtitle")}</p>
                  </div>
                </div>
                <div className="admin-distribution-bars">
                  <div className="admin-dist-row">
                    <div className="admin-dist-labels">
                      <span>{t("admin.studentsVsTeachers")}</span>
                      <strong>{stats?.students ?? 0} / {stats?.teachers ?? 0}</strong>
                    </div>
                    <div className="admin-progress-bar">
                      <div
                        className="admin-progress-fill"
                        style={{
                          width: `${(stats?.students || 0) + (stats?.teachers || 0) > 0
                            ? Math.round(((stats?.students || 0) / ((stats?.students || 0) + (stats?.teachers || 0))) * 100)
                            : 50}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="admin-dist-row">
                    <div className="admin-dist-labels">
                      <span>{t("admin.publishedVsDraft")}</span>
                      <strong>{stats?.publishedCourses ?? 0} / {stats?.draftCourses ?? 0}</strong>
                    </div>
                    <div className="admin-progress-bar">
                      <div
                        className="admin-progress-fill"
                        style={{
                          width: `${(stats?.publishedCourses || 0) + (stats?.draftCourses || 0) > 0
                            ? Math.round(((stats?.publishedCourses || 0) / ((stats?.publishedCourses || 0) + (stats?.draftCourses || 0))) * 100)
                            : 50}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div className="admin-quick-actions-row">
                  <Button type="button" variant="secondary" onClick={() => chooseTab("applications", { applicationStatus: "pending" })}>
                    {t("admin.applications")} ({stats?.pendingApplications ?? 0})
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => chooseTab("analytics")}>
                    {t("sidebar.adminAnalytics")}
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => chooseTab("enrollments")}>
                    {t("sidebar.adminEnrollments")}
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => chooseTab("notifications")}>
                    {t("sidebar.adminNotifications")}
                  </Button>
                </div>
              </section>

              <section className="admin-workspace-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>{t("admin.healthTitle")}</h2>
                    <p>{t("admin.healthSubtitle")}</p>
                  </div>
                </div>

                <div className="admin-ratio-list">
                  <div className="admin-ratio-item">
                    <div className="admin-ratio-meta">
                      <span>{t("admin.verifiedRate")}</span>
                      <strong>{ratios.verifiedPct}%</strong>
                    </div>
                    <div className="admin-ratio-track"><span style={{ width: `${ratios.verifiedPct}%` }} /></div>
                  </div>
                  <div className="admin-ratio-item">
                    <div className="admin-ratio-meta">
                      <span>{t("admin.publishedRatio")}</span>
                      <strong>{ratios.publishedPct}%</strong>
                    </div>
                    <div className="admin-ratio-track"><span style={{ width: `${ratios.publishedPct}%` }} /></div>
                  </div>
                  <div className="admin-ratio-item">
                    <div className="admin-ratio-meta">
                      <span>{t("admin.teacherRatio")}</span>
                      <strong>{ratios.teacherPct}%</strong>
                    </div>
                    <div className="admin-ratio-track"><span style={{ width: `${ratios.teacherPct}%` }} /></div>
                  </div>
                </div>

                <div className="admin-controls-block">
                  <h3>{t("admin.actionControls")}</h3>
                  <div className="admin-quick-links">
                    <button type="button" onClick={() => chooseTab("applications", { applicationStatus: "pending" })}>
                      {t("admin.reviewApplicationsLink")}
                      {(stats?.pendingApplications ?? 0) > 0 && (
                        <span className="admin-tab-badge">{stats.pendingApplications}</span>
                      )}
                    </button>
                    <button type="button" onClick={() => chooseTab("users")}>{t("admin.usersList")}</button>
                    <button type="button" onClick={() => chooseTab("courses", { status: "draft" })}>{t("admin.courseReview")}</button>
                    <button type="button" onClick={() => chooseTab("activity")}>{t("admin.activityLog")}</button>
                  </div>
                </div>
              </section>

              <section className="admin-workspace-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>{t("admin.recentAuditTitle")}</h2>
                    <p>{recentAuditLogs.length} {t("admin.entries")}</p>
                  </div>
                  <button type="button" className="admin-link-btn" onClick={() => chooseTab("audit")}>
                    {t("admin.viewAllLogs")} →
                  </button>
                </div>

                {recentAuditLogs.length === 0 ? (
                  <p className="admin-workspace-empty">{t("admin.noAuditLogs")}</p>
                ) : (
                  <ul className="admin-audit-feed">
                    {recentAuditLogs.map((log) => (
                      <li key={log._id} className="admin-audit-feed-item">
                        <div className="admin-audit-feed-main">
                          <strong>{formatAuditAction(log.action, t)}</strong>
                          <span>{log.actor?.name || log.actorRole || "—"}</span>
                        </div>
                        <div className="admin-audit-feed-meta">
                          <span className="admin-chip">{log.targetType}</span>
                          <time>{formatCourseDate(log.createdAt, language, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</time>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          ) : (
            <section className="admin-workspace-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>{t(tabs.find((tab) => tab.id === activeTab)?.label || "")}</h2>
                  <p>{pagination.total} {t("admin.entries")}</p>
                </div>
                <div className="admin-panel-heading-actions">
                  {["users", "teachers", "courses"].includes(activeTab) && (
                    <button
                      type="button"
                      className="admin-secondary-btn"
                      onClick={exportCurrentTable}
                      disabled={records.length === 0 || isListLoading}
                    >
                      {t("admin.exportCsv")}
                    </button>
                  )}
                  {activeTab === "courses" && (
                    <Link className="admin-link-btn" to="/manage/courses">{t("admin.editCourses")} →</Link>
                  )}
                </div>
              </div>

              <div className="admin-list-controls">
                {["users", "teachers", "courses"].includes(activeTab) && (
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(event) => updateSearch(event.target.value)}
                    placeholder={activeTab === "courses" ? t("admin.courseSearch") : t("admin.nameSearch")}
                    aria-label={t("admin.searchList")}
                  />
                )}
                {activeTab === "users" && (
                  <select value={role} onChange={(event) => updateFilter(setRole, event.target.value)} aria-label={t("admin.filterRole")}>
                    <option value="all">{t("admin.filterRoles")}</option>
                    <option value="student">{t("teacher.students")}</option>
                    <option value="teacher">{t("admin.teachers")}</option>
                    <option value="admin">{t("teacher.adminTitle")}</option>
                  </select>
                )}
                {activeTab === "courses" && (
                  <select value={status} onChange={(event) => updateFilter(setStatus, event.target.value)} aria-label={t("admin.filterStatus")}>
                    <option value="all">{t("admin.filterStatuses")}</option>
                    <option value="published">{t("teacher.published")}</option>
                    <option value="draft">{t("teacher.drafts")}</option>
                  </select>
                )}
                {activeTab === "applications" && (
                  <select value={applicationStatus} onChange={(event) => updateFilter(setApplicationStatus, event.target.value)} aria-label={t("admin.filterStatus")}>
                    <option value="pending">{t("admin.statusPending")}</option>
                    <option value="approved">{t("admin.statusApproved")}</option>
                    <option value="rejected">{t("admin.statusRejected")}</option>
                    <option value="all">{t("admin.statusAll")}</option>
                  </select>
                )}
                {activeTab === "enrollments" && (
                  <>
                    <select value={enrollmentStatus} onChange={(event) => updateFilter(setEnrollmentStatus, event.target.value)} aria-label={t("admin.statusCol")}>
                      <option value="all">{t("admin.allStatuses")}</option>
                      <option value="active">{t("admin.enrollmentStatus.active")}</option>
                      <option value="completed">{t("admin.enrollmentStatus.completed")}</option>
                      <option value="dropped">{t("admin.enrollmentStatus.dropped")}</option>
                    </select>
                    <select value={enrollmentSort} onChange={(event) => updateFilter(setEnrollmentSort, event.target.value)} aria-label={t("admin.sortLabel")}>
                      <option value="newest">{t("admin.sortNewest")}</option>
                      <option value="progress_desc">{t("admin.sortProgressDesc")}</option>
                      <option value="progress_asc">{t("admin.sortProgressAsc")}</option>
                      <option value="last_accessed">{t("admin.sortLastAccessed")}</option>
                    </select>
                  </>
                )}
                {activeTab === "audit" && (
                  <select value={auditAction} onChange={(event) => updateFilter(setAuditAction, event.target.value)} aria-label={t("admin.colAction")}>
                    <option value="all">{t("admin.allActions")}</option>
                    <option value="admin.user_role_updated">{t("admin.actionRoleUpdated")}</option>
                    <option value="admin.user_updated">{t("admin.actionUserUpdated")}</option>
                    <option value="admin.user_deleted">{t("admin.actionUserDeleted")}</option>
                    <option value="admin.course_status_updated">{t("admin.actionCourseStatus")}</option>
                    <option value="admin.course_deleted">{t("admin.actionCourseDeleted")}</option>
                    <option value="admin.teacher_application_approved">{t("admin.actionAppApproved")}</option>
                    <option value="admin.teacher_application_rejected">{t("admin.actionAppRejected")}</option>
                  </select>
                )}
                {activeTab === "activity" && (
                  <select value={activityEvent} onChange={(event) => updateFilter(setActivityEvent, event.target.value)} aria-label={t("admin.colEvent")}>
                    <option value="all">{t("admin.allEvents")}</option>
                    <option value="api.request">api.request</option>
                    <option value="course.viewed">course.viewed</option>
                    <option value="lesson.opened">lesson.opened</option>
                  </select>
                )}
                {hasActiveFilters && (
                  <button type="button" className="admin-clear-btn" onClick={clearFilters}>
                    {t("admin.clearFilters")}
                  </button>
                )}
              </div>

              {actionError && <p className="admin-action-error" role="alert">{actionError}</p>}

              {isListLoading ? (
                <p className="admin-workspace-state" role="status">{t("admin.listLoading")}</p>
              ) : records.length === 0 ? (
                <p className="admin-workspace-empty">
                  {activeTab === "audit"
                    ? t("admin.noAuditLogs")
                    : activeTab === "activity"
                      ? t("admin.noActivityLogs")
                      : t("admin.noMatchingRecords")}
                </p>
              ) : activeTab === "enrollments" ? (
                <AdminEnrollmentsPanel
                  enrollments={records}
                  isLoading={isListLoading}
                  error={listError}
                  onRetry={() => setRetry((c) => c + 1)}
                  formatDate={(value) => formatCourseDate(value, language)}
                  getCourseTitle={(course) => getLocalizedCourseText(course, language, "title", course?.title || "—")}
                  t={t}
                />
              ) : activeTab === "applications" ? (
                <div className="admin-app-list">
                  {records.map((app) => {
                    const appId = app.id || app._id;
                    const isPending = app.status === "pending";
                    const isBusy = updatingRecordId === `app:${appId}`;
                    return (
                      <article key={appId} className="admin-app-card">
                        <div className="admin-app-head">
                          <div>
                            <strong>{app.user?.name || "—"}</strong>
                            <small>{app.user?.email || ""}</small>
                          </div>
                          <span className={`admin-status-pill is-${app.status}`}>
                            {app.status === "approved"
                              ? t("admin.statusApproved")
                              : app.status === "rejected"
                                ? t("admin.statusRejected")
                                : t("admin.statusPending")}
                          </span>
                        </div>
                        {app.bio && <p className="admin-app-bio">{app.bio}</p>}
                        {Array.isArray(app.expertise) && app.expertise.length > 0 && (
                          <div className="admin-app-tags">
                            {app.expertise.map((tag) => <span key={tag} className="admin-chip">{tag}</span>)}
                          </div>
                        )}
                        {app.portfolioUrl && (
                          <a className="admin-link-btn" href={app.portfolioUrl} target="_blank" rel="noreferrer noopener">
                            {app.portfolioUrl} ↗
                          </a>
                        )}
                        {app.reviewNote && !isPending && (
                          <p className="admin-app-note"><strong>{t("admin.reviewedByNote")}:</strong> {app.reviewNote}</p>
                        )}
                        {isPending && (
                          <div className="admin-app-actions">
                            <input
                              type="text"
                              value={reviewNotes[appId] || ""}
                              maxLength={600}
                              placeholder={t("admin.reviewNotePlaceholder")}
                              onChange={(event) => {
                                const val = event.target.value;
                                setReviewNotes((prev) => ({ ...prev, [appId]: val }));
                              }}
                            />
                            <button
                              type="button"
                              className="admin-btn-approve"
                              disabled={isBusy}
                              onClick={() => reviewApplication(app, "approved")}
                            >
                              {isBusy ? t("admin.saveInProgress") : t("admin.approve")}
                            </button>
                            <button
                              type="button"
                              className="admin-btn-reject"
                              disabled={isBusy}
                              onClick={() => reviewApplication(app, "rejected")}
                            >
                              {t("admin.reject")}
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="admin-table-scroll">
                  <table className="admin-workspace-table">
                    {activeTab === "users" && (
                      <>
                        <thead>
                          <tr>
                            <th>{t("admin.users")}</th>
                            <th>{t("admin.filterRole")}</th>
                            <th>{t("auth.email")}</th>
                            <th>{t("admin.registered")}</th>
                            <th>{t("admin.actions")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((user) => {
                            const normalizedRole = user.role === "instructor" ? "teacher" : user.role;
                            const isSelf = String(user._id) === String(currentUser?.id);
                            const isAdminUser = user.role === "admin";
                            const disabled = isAdminUser
                              || isSelf
                              || updatingRecordId === `user:${user._id}`;
                            return (
                              <tr key={user._id}>
                                <td><strong>{user.name}</strong></td>
                                <td>
                                  <select
                                    className="admin-inline-role"
                                    value={normalizedRole}
                                    aria-label={`${user.name} ${t("admin.userRole")}`}
                                    disabled={disabled}
                                    onChange={(event) => {
                                      const nextRole = event.target.value;
                                      if (nextRole !== normalizedRole) {
                                        setPendingRoleChange({ user, nextRole });
                                      }
                                    }}
                                  >
                                    <option value="student">{t("teacher.student")}</option>
                                    <option value="teacher">{t("admin.teachers")}</option>
                                    <option value="admin" disabled>{t("teacher.adminTitle")}</option>
                                  </select>
                                  {updatingRecordId === `user:${user._id}` && (
                                    <small role="status">{t("admin.saveInProgress")}</small>
                                  )}
                                </td>
                                <td>
                                  <span>{user.email}</span>
                                  <small className={user.emailVerified ? "is-verified" : ""}>
                                    {user.emailVerified ? t("admin.verified") : t("admin.unverified")}
                                  </small>
                                </td>
                                <td>{formatCourseDate(user.createdAt, language, { year: "numeric", month: "short", day: "numeric" }) || t("shared.notProvided")}</td>
                                <td>
                                  <div className="admin-course-actions">
                                    <button
                                      type="button"
                                      disabled={(isAdminUser && !isSelf) || updatingRecordId === `user:${user._id}`}
                                      onClick={() => openEditUser(user)}
                                    >
                                      {t("admin.edit")}
                                    </button>
                                    {!isAdminUser && !isSelf && (
                                      <button
                                        type="button"
                                        className="admin-danger-btn"
                                        disabled={updatingRecordId === `user:${user._id}`}
                                        onClick={() => setDeletingTarget({ type: "user", record: user })}
                                      >
                                        {t("admin.delete")}
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </>
                    )}

                    {activeTab === "teachers" && (
                      <>
                        <thead>
                          <tr>
                            <th>{t("admin.teachers")}</th>
                            <th>{t("auth.email")}</th>
                            <th>{t("admin.courses")}</th>
                            <th>{t("admin.registered")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((teacher) => (
                            <tr key={teacher._id}>
                              <td>
                                <strong>{teacher.name}</strong>
                                <small>{teacher.emailVerified ? t("admin.verifiedAccount") : t("admin.unverifiedAccount")}</small>
                              </td>
                              <td>{teacher.email}</td>
                              <td><span className="admin-chip">{teacher.courseCount ?? 0}</span></td>
                              <td>{formatCourseDate(teacher.createdAt, language, { year: "numeric", month: "short", day: "numeric" }) || t("shared.notProvided")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </>
                    )}

                    {activeTab === "courses" && (
                      <>
                        <thead>
                          <tr>
                            <th>{t("admin.courses")}</th>
                            <th>{t("admin.teachers")}</th>
                            <th>{t("courseManagement.status")}</th>
                            <th>{t("admin.enrollmentsCount")}</th>
                            <th>{t("admin.lastUpdated")}</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((course) => (
                            <tr key={course._id}>
                              <td>
                                <strong>{getLocalizedCourseText(course, "title", language)}</strong>
                                <small>{course.category}</small>
                              </td>
                              <td>{course.teacher?.name || t("admin.notSpecifiedTeacher")}</td>
                              <td>
                                <span className={`admin-status-pill is-${course.status === "published" ? "approved" : "pending"}`}>
                                  {course.status === "published" ? t("teacher.published") : t("teacher.draft")}
                                </span>
                              </td>
                              <td><span className="admin-chip">{course.enrollmentCount ?? 0}</span></td>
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
                                  <Link to={`/courses/${encodeURIComponent(course._id)}`}>{t("admin.viewCourse")}</Link>
                                  <Link to={`/manage/courses?edit=${encodeURIComponent(course._id)}`}>{t("admin.edit")}</Link>
                                  <button
                                    type="button"
                                    className="admin-danger-btn"
                                    disabled={updatingRecordId === `course:${course._id}`}
                                    onClick={() => setDeletingTarget({ type: "course", record: course })}
                                  >
                                    {t("admin.delete")}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </>
                    )}

                    {activeTab === "enrollments" && (
                  <>
                    <select value={enrollmentStatus} onChange={(event) => updateFilter(setEnrollmentStatus, event.target.value)} aria-label={t("admin.statusCol")}>
                      <option value="all">{t("admin.allStatuses")}</option>
                      <option value="active">{t("admin.enrollmentStatus.active")}</option>
                      <option value="completed">{t("admin.enrollmentStatus.completed")}</option>
                      <option value="dropped">{t("admin.enrollmentStatus.dropped")}</option>
                    </select>
                    <select value={enrollmentSort} onChange={(event) => updateFilter(setEnrollmentSort, event.target.value)} aria-label={t("admin.sortLabel")}>
                      <option value="newest">{t("admin.sortNewest")}</option>
                      <option value="progress_desc">{t("admin.sortProgressDesc")}</option>
                      <option value="progress_asc">{t("admin.sortProgressAsc")}</option>
                      <option value="last_accessed">{t("admin.sortLastAccessed")}</option>
                    </select>
                  </>
                )}
                {activeTab === "audit" && (
                      <>
                        <thead>
                          <tr>
                            <th>{t("admin.colAction")}</th>
                            <th>{t("admin.colActor")}</th>
                            <th>{t("admin.colTarget")}</th>
                            <th>{t("admin.colTime")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((log) => (
                            <tr key={log._id}>
                              <td><strong>{formatAuditAction(log.action, t)}</strong></td>
                              <td>
                                <strong>{log.actor?.name || "—"}</strong>
                                <small>{log.actor?.email || log.actorRole || ""}</small>
                              </td>
                              <td>
                                <span className="admin-chip">{log.targetType}</span>
                                {log.targetId && <small className="mono">{log.targetId}</small>}
                              </td>
                              <td>{formatCourseDate(log.createdAt, language, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
                            </tr>
                          ))}
                        </tbody>
                      </>
                    )}

                    {activeTab === "activity" && (
                      <>
                        <thead>
                          <tr>
                            <th>{t("admin.colEvent")}</th>
                            <th>{t("admin.colActor")}</th>
                            <th>{t("admin.colEndpoint")}</th>
                            <th>{t("admin.colStatus")}</th>
                            <th>{t("admin.colDuration")}</th>
                            <th>{t("admin.colTime")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((item) => (
                            <tr key={item._id}>
                              <td><span className="admin-chip">{item.eventType}</span></td>
                              <td>
                                <strong>{item.user?.name || "—"}</strong>
                                <small>{item.userRole || ""}</small>
                              </td>
                              <td className="mono">{item.method ? `${item.method} ${item.path}` : (item.path || "—")}</td>
                              <td>
                                <span className={`admin-code-pill is-${statusCodeTone(item.statusCode)}`}>
                                  {item.statusCode ?? "—"}
                                </span>
                              </td>
                              <td className="mono">{item.durationMs != null ? `${item.durationMs} ms` : "—"}</td>
                              <td>{formatCourseDate(item.createdAt, language, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
                            </tr>
                          ))}
                        </tbody>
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

      {editingUser && (
        <div className="admin-modal-backdrop" role="presentation" onClick={() => setEditingUser(null)}>
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-edit-user-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="admin-edit-user-title">{t("admin.editUser")}</h2>
            <form className="admin-modal-form" onSubmit={saveEditedUser}>
              <label>
                <span>{t("admin.fieldName")}</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={editUserForm.name}
                  onChange={(event) => setEditUserForm((prev) => ({ ...prev, name: event.target.value }))}
                />
              </label>
              <label>
                <span>{t("admin.fieldEmail")}</span>
                <input
                  type="email"
                  required
                  value={editUserForm.email}
                  onChange={(event) => setEditUserForm((prev) => ({ ...prev, email: event.target.value }))}
                />
              </label>
              {editingUser.role !== "admin" && String(editingUser._id) !== String(currentUser?.id) && (
                <label>
                  <span>{t("admin.filterRole")}</span>
                  <select
                    value={editUserForm.role}
                    onChange={(event) => setEditUserForm((prev) => ({ ...prev, role: event.target.value }))}
                  >
                    <option value="student">{t("teacher.student")}</option>
                    <option value="teacher">{t("admin.teachers")}</option>
                  </select>
                </label>
              )}
              <label className="admin-checkbox-label">
                <input
                  type="checkbox"
                  checked={editUserForm.emailVerified}
                  onChange={(event) => setEditUserForm((prev) => ({ ...prev, emailVerified: event.target.checked }))}
                />
                <span>{t("admin.fieldVerified")}</span>
              </label>
              <div className="admin-modal-actions">
                <button type="button" className="admin-secondary-btn" onClick={() => setEditingUser(null)}>
                  {t("admin.cancel")}
                </button>
                <button type="submit" className="admin-primary-btn" disabled={updatingRecordId === `user:${editingUser._id}`}>
                  {updatingRecordId === `user:${editingUser._id}` ? t("admin.saveInProgress") : t("admin.saveChanges")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingTarget && (
        <div className="admin-modal-backdrop" role="presentation" onClick={() => setDeletingTarget(null)}>
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-delete-confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="admin-delete-confirm-title">
              {t(deletingTarget.type === "user" ? "admin.confirmDeleteUserTitle" : "admin.confirmDeleteCourseTitle")}
            </h2>
            <p>
              {deletingTarget.type === "user"
                ? t("admin.confirmDeleteUserDesc", { name: deletingTarget.record.name })
                : t("admin.confirmDeleteCourseDesc", { title: getLocalizedCourseText(deletingTarget.record, "title", language) })}
            </p>
            <div className="admin-modal-actions">
              <button type="button" className="admin-secondary-btn" onClick={() => setDeletingTarget(null)}>
                {t("admin.cancel")}
              </button>
              <button type="button" className="admin-danger-solid-btn" onClick={confirmDelete}>
                {t("admin.delete")}
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingRoleChange && (
        <div className="admin-modal-backdrop" role="presentation" onClick={() => setPendingRoleChange(null)}>
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-role-confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="admin-role-confirm-title">{t("admin.confirmRoleTitle")}</h2>
            <p>
              {t("admin.confirmRoleDesc", {
                name: pendingRoleChange.user.name,
                role: pendingRoleChange.nextRole === "teacher" ? t("admin.teachers") : t("teacher.student"),
              })}
            </p>
            <div className="admin-modal-actions">
              <button type="button" className="admin-secondary-btn" onClick={() => setPendingRoleChange(null)}>
                {t("admin.cancel")}
              </button>
              <button type="button" className="admin-primary-btn" onClick={confirmRoleChange}>
                {t("admin.confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
