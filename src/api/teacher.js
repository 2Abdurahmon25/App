export async function getTeacherDashboard(request) {
  return request("/teacher/dashboard");
}

export async function getTeacherCourses(request) {
  return request("/teacher/courses");
}

export async function getTeacherStudents(request, params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.course) query.set("course", params.course);
  if (params.status) query.set("status", params.status);
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  const suffix = query.toString();
  return request(`/teacher/students${suffix ? `?${suffix}` : ""}`);
}

export async function getTeacherStudent(request, studentId) {
  return request(`/teacher/students/${encodeURIComponent(studentId)}`);
}

export async function getTeacherAnalytics(request) {
  return request("/teacher/analytics");
}
