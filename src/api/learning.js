export async function learningRequest(request, path, options = {}) {
  return request(`/learning${path}`, options);
}

export function getCourseQuizzes(request, courseId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes`);
}

export function getQuiz(request, courseId, quizId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quizId)}`);
}

export function startQuiz(request, courseId, quizId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quizId)}/start`, {
    method:"POST",
  });
}

export function submitQuiz(request, courseId, quizId, answers) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quizId)}/attempts`, {
    method:"POST",
    body:{ answers },
  });
}

export function requestQuizHint(request, courseId, quizId, questionId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quizId)}/hint`, {
    method:"POST",
    body:{ questionId },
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

export function deleteDiscussion(request, courseId, discussionId) {
  return learningRequest(
    request,
    `/courses/${encodeURIComponent(courseId)}/discussions/${encodeURIComponent(discussionId)}`,
    { method: "DELETE" },
  );
}

export function getCourseReviews(request, courseId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/reviews`);
}

export function saveCourseReview(request, courseId, review) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/reviews`, {
    method: "POST",
    body: review,
  });
}

export function deleteMyCourseReview(request, courseId) {
  return learningRequest(
    request,
    `/courses/${encodeURIComponent(courseId)}/reviews/mine`,
    { method: "DELETE" },
  );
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

export function getManagedQuizzes(request, courseId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes/manage`);
}

export function saveManagedQuiz(request, courseId, quizId, quiz) {
  const path = quizId
    ? `/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quizId)}`
    : `/courses/${encodeURIComponent(courseId)}/quizzes`;
  return learningRequest(request, path, {
    method: quizId ? "PATCH" : "POST",
    body: quiz,
  });
}

export function deleteManagedQuiz(request, courseId, quizId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quizId)}`, {
    method: "DELETE",
  });
}

export function getQuizAnalytics(request, courseId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/quiz-analytics`);
}

export function getManagedAnnouncements(request, courseId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/announcements/manage`);
}

export function saveAnnouncement(request, courseId, announcementId, announcement) {
  const path = announcementId
    ? `/courses/${encodeURIComponent(courseId)}/announcements/${encodeURIComponent(announcementId)}`
    : `/courses/${encodeURIComponent(courseId)}/announcements`;
  return learningRequest(request, path, {
    method: announcementId ? "PATCH" : "POST",
    body: announcement,
  });
}

export function deleteAnnouncement(request, courseId, announcementId) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/announcements/${encodeURIComponent(announcementId)}`, {
    method: "DELETE",
  });
}

export function updateLesson(request, courseId, lessonId, lesson) {
  return learningRequest(request, `/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`, {
    method: "PATCH",
    body: lesson,
  });
}
