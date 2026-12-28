export async function getMyTeacherApplication(request) {
  return request("/teacher-applications/me");
}

export async function submitTeacherApplication(request, payload) {
  return request("/teacher-applications", {
    method: "POST",
    body: payload,
  });
}
