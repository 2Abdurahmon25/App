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
      "Cannot reach the course API. Check that the backend is running and VITE_API_URL points to it.",
      { cause: error },
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    if (!response.ok) {
      const error = new Error(
        `The course API returned an unsuccessful response (HTTP ${response.status}).`,
      );
      error.status = response.status;
      throw error;
    }

    throw new Error("The server returned an invalid course response.");
  }

  if (!response.ok) {
    const error = new Error(
      data?.message || "The course request could not be completed.",
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

export async function getCourses(signal) {
  const data = await requestCourseApi("/courses", signal);
  if (!Array.isArray(data?.courses)) {
    throw new Error("The server returned an invalid course list.");
  }

  return data.courses;
}

export async function getCourse(courseId, signal) {
  const data = await requestCourseApi(
    `/courses/${encodeURIComponent(courseId)}`,
    signal,
  );
  if (!data?.course) {
    throw new Error("The server returned an invalid course.");
  }

  return data.course;
}
