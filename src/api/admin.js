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
