export async function learningRequest(request, path, options = {}) {
  return request(`/learning${path}`, options);
}

export function getCourseQuizzes(request, courseId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes`);
}

export function getQuiz(request, courseId, quizId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quizId)}`);
}

export function submitQuiz(request, courseId, quizId, answers) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quizId)}/attempts`, {
    method:"POST",
    body:{ answers },
  });
}

export function getAnnouncements(request, courseId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/announcements`);
}

export function getDiscussions(request, courseId, lessonId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/discussions`);
}

export function createDiscussion(request, courseId, lessonId, body, parent) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/discussions`, {
    method:"POST",
    body:{ body, ...(parent ? { parent } : {}) },
  });
}

export function getNotes(request, courseId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/notes`);
}

export function saveNote(request, courseId, lessonId, body, noteId) {
  const path = noteId
    ? `/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes/${encodeURIComponent(noteId)}`
    : `/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes`;
  return learningRequest(request, path, { method:noteId ? "PATCH" : "POST", body:{ body } });
}

export function deleteNote(request, courseId, noteId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/notes/${encodeURIComponent(noteId)}`, { method:"DELETE" });
}

export function toggleBookmark(request, courseId, lessonId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/bookmark`, { method:"POST" });
}

export function getBookmarks(request) {
  return learningRequest(request, "/bookmarks");
}
