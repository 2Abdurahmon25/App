function buildQuery(params) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") query.set(key, String(value));
  });
  return query.toString();
}

export async function getAdminDashboard(request) {
  return request("/admin/dashboard");
}

export async function getAdminUsers(request, params = {}) {
  return request(`/admin/users?${buildQuery(params)}`);
}

export async function getAdminTeachers(request, params = {}) {
  return request(`/admin/teachers?${buildQuery(params)}`);
}

export async function getAdminCourses(request, params = {}) {
  return request(`/admin/courses?${buildQuery(params)}`);
}

export async function updateAdminUserRole(request, userId, role) {
  return request(`/admin/users/${encodeURIComponent(userId)}/role`, {
    method: "PATCH",
    body: { role },
  });
}

export async function updateAdminCourseStatus(request, courseId, status) {
  return request(`/admin/courses/${encodeURIComponent(courseId)}/status`, {
    method: "PATCH",
    body: { status },
  });
}

export async function getAdminTeacherApplications(request, params = {}) {
  return request(`/admin/teacher-applications?${buildQuery(params)}`);
}

export async function reviewAdminTeacherApplication(request, applicationId, decision, reviewNote = "") {
  return request(`/admin/teacher-applications/${encodeURIComponent(applicationId)}/review`, {
    method: "PATCH",
    body: { decision, reviewNote },
  });
}

export async function getAdminAuditLogs(request, params = {}) {
  return request(`/admin/audit-logs?${buildQuery(params)}`);
}

export async function getAdminActivityLogs(request, params = {}) {
  return request(`/admin/activity?${buildQuery(params)}`);
}

export async function updateAdminUser(request, userId, payload) {
  return request(`/admin/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function deleteAdminUser(request, userId) {
  return request(`/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
}

export async function deleteAdminCourse(request, courseId) {
  return request(`/admin/courses/${encodeURIComponent(courseId)}`, {
    method: "DELETE",
  });
}

export async function getAdminAnalytics(request, range = "30d") {
  return request(`/admin/analytics?${buildQuery({ range })}`);
}

export async function getAdminEnrollments(request, params = {}) {
  return request(`/admin/enrollments?${buildQuery(params)}`);
}

export async function getMyNotifications(request, params = {}) {
  return request(`/notifications?${buildQuery(params)}`);
}

export async function markNotificationRead(request, notificationId) {
  return request(`/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: "PATCH",
  });
}

export async function markAllNotificationsRead(request) {
  return request("/notifications/read-all", {
    method: "PATCH",
  });
}
