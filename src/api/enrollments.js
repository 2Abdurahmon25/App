export async function enrollInCourse(request, courseId) {
  const data = await request(`/enrollments/${encodeURIComponent(courseId)}`, {
    method: "POST",
  });

  if (!data?.enrollment) {
    throw new Error("Server yozilish ma’lumotini noto‘g‘ri qaytardi.");
  }

  return data.enrollment;
}

export async function unenrollCourse(request, courseId) {
  return request(`/enrollments/${encodeURIComponent(courseId)}`, {
    method: "DELETE",
  });
}

export async function getMyEnrollments(request) {
  const data = await request("/enrollments/my");

  if (!Array.isArray(data?.enrollments)) {
    throw new Error("Server yozilgan kurslar ro‘yxatini noto‘g‘ri yubordi.");
  }

  return data.enrollments;
}

export async function getEnrollmentStatus(request, courseId) {
  const data = await request(
    `/enrollments/${encodeURIComponent(courseId)}/status`,
  );

  if (typeof data?.enrolled !== "boolean") {
    throw new Error("Server yozilish holatini noto‘g‘ri qaytardi.");
  }

  return {
    enrolled: data.enrolled,
    enrollment: data.enrollment || null,
  };
}

export async function getStudentDashboard(request) {
  return request("/enrollments/dashboard");
}

export async function toggleLessonProgress(request, courseId, lessonId, completed) {
  const data = await request(
    `/enrollments/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
    { method: "PATCH", body: { completed } },
  );
  return data.enrollment;
}
