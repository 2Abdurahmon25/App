import { apiRequest } from "./client.js";

export async function getCourses(signal) {
  const firstPage = await getCoursesCatalog({ page: 1, limit: 50 }, signal);
  const courses = [...firstPage.courses];

  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const result = await getCoursesCatalog({ page, limit: 50 }, signal);
    courses.push(...result.courses);
  }

  return courses;
}

export async function getCoursesCatalog(params = {}, signal) {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.category && params.category !== "all") query.set("category", params.category);
  if (params.difficulty && params.difficulty !== "all") query.set("difficulty", params.difficulty);
  if (params.sort) query.set("sort", params.sort);
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));

  const qs = query.toString();
  const data = await apiRequest(`/courses${qs ? `?${qs}` : ""}`, { signal });
  if (!Array.isArray(data?.courses)) {
    throw new Error("Server kurslar ro‘yxatini noto‘g‘ri yubordi.");
  }

  if (
    !data.pagination
    || !Number.isInteger(data.pagination.page)
    || !Number.isInteger(data.pagination.limit)
    || !Number.isInteger(data.pagination.total)
    || !Number.isInteger(data.pagination.totalPages)
  ) {
    throw new Error("Server kurslar uchun sahifalash ma’lumotini noto‘g‘ri yubordi.");
  }

  return {
    courses: data.courses,
    categories: Array.isArray(data.categories) ? data.categories : [],
    categoryCounts: data.categoryCounts && typeof data.categoryCounts === "object" ? data.categoryCounts : {},
    difficulties: Array.isArray(data.difficulties) ? data.difficulties : [],
    pagination: data.pagination,
  };
}

export async function getPlatformStats(signal) {
  return apiRequest("/stats", { signal });
}

export async function getCourse(courseId, request, signal) {
  const data = await request(
    `/courses/${encodeURIComponent(courseId)}`,
    { signal },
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
      typeof value === "object" ? JSON.stringify(value) : String(value),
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
