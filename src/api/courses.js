const apiBaseUrl = (
  import.meta.env.VITE_API_URL || "/api"
).replace(/\/+$/, "");

async function requestCourseApi(path, signal) {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { signal });
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") {
      throw error;
    }

    throw new Error(
      "Kurslar serveriga ulanib bo‘lmadi. API serveri ishlayotganini va VITE_API_URL manzili to‘g‘ri sozlanganini tekshiring.",
      { cause: error },
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    if (!response.ok) {
      const error = new Error(
        `Kurslar serveridan xatolik javobi keldi (HTTP ${response.status}).`,
      );
      error.status = response.status;
      throw error;
    }

    throw new Error("Server kurslar bo‘yicha noto‘g‘ri javob qaytardi.");
  }

  if (!response.ok) {
    const error = new Error(
      data?.message || "Kurslar bo‘yicha so‘rovni bajarib bo‘lmadi.",
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

export async function getCourses(signal) {
  const data = await requestCourseApi("/courses", signal);
  if (!Array.isArray(data?.courses)) {
    throw new Error("Server kurslar ro‘yxatini noto‘g‘ri yubordi.");
  }

  return data.courses;
}

export async function getCourse(courseId, signal) {
  const data = await requestCourseApi(
    `/courses/${encodeURIComponent(courseId)}`,
    signal,
  );
  if (!data?.course) {
    throw new Error("Server kurs ma’lumotini noto‘g‘ri yubordi.");
  }

  return data.course;
}

export async function getManagedCourses(request) {
  const data = await request("/courses/manage");
  if (!Array.isArray(data?.courses)) {
    throw new Error("Server boshqariladigan kurslar ro‘yxatini noto‘g‘ri yubordi.");
  }
  return data.courses;
}

export async function getCourseInstructors(request) {
  const data = await request("/courses/manage/instructors");
  if (!Array.isArray(data?.instructors)) {
    throw new Error("Server o‘qituvchilar ro‘yxatini noto‘g‘ri yubordi.");
  }
  return data.instructors;
}

function createCourseFormData(courseData) {
  const formData = new FormData();
  for (const [field, value] of Object.entries(courseData)) {
    if (value === undefined || value === null || field === "coverFile") continue;
    formData.set(
      field,
      Array.isArray(value) ? JSON.stringify(value) : String(value),
    );
  }
  if (courseData.coverFile) {
    formData.set("coverImage", courseData.coverFile);
  }
  return formData;
}

export async function createCourse(request, courseData) {
  const data = await request("/courses", {
    method: "POST",
    body: createCourseFormData(courseData),
  });
  if (!data?.course) {
    throw new Error("Server yaratilgan kurs ma’lumotini noto‘g‘ri qaytardi.");
  }
  return data.course;
}

export async function updateCourse(request, courseId, courseData) {
  const data = await request(`/courses/${encodeURIComponent(courseId)}`, {
    method: "PATCH",
    body: createCourseFormData(courseData),
  });
  if (!data?.course) {
    throw new Error("Server yangilangan kurs ma’lumotini noto‘g‘ri qaytardi.");
  }
  return data.course;
}

export async function deleteCourse(request, courseId) {
  return request(`/courses/${encodeURIComponent(courseId)}`, {
    method: "DELETE",
  });
}
