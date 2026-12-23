const API_URL = (process.env.ACADEMIA_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");
const BOT_SECRET = process.env.TELEGRAM_BOT_SECRET || "";

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Bot-Secret": BOT_SECRET,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `API error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function getUserContext(telegramId) {
  return request(`/telegram/bot/context/${encodeURIComponent(String(telegramId))}`);
}

export function completeAccountLink({ token, telegramId, telegramUsername, language }) {
  return request("/telegram/link", {
    method: "POST",
    body: JSON.stringify({ token, telegramId: String(telegramId), telegramUsername, language }),
  });
}

export function updateLanguage(telegramId, language) {
  return request("/telegram/bot/language", {
    method: "PATCH",
    body: JSON.stringify({ telegramId: String(telegramId), language }),
  });
}

export function getStudentCourses(telegramId) {
  return request(`/telegram/bot/student/${encodeURIComponent(String(telegramId))}/courses`);
}

export function getStudentCertificates(telegramId) {
  return request(`/telegram/bot/student/${encodeURIComponent(String(telegramId))}/certificates`);
}

export function updateReminders(telegramId, reminderPreferences) {
  return request("/telegram/bot/reminders", {
    method: "PATCH",
    body: JSON.stringify({ telegramId: String(telegramId), reminderPreferences }),
  });
}

export function getTeacherAnalytics(telegramId) {
  return request(`/telegram/bot/teacher/${encodeURIComponent(String(telegramId))}/analytics`);
}

export function getAdminDashboard(telegramId) {
  return request(`/telegram/bot/admin/${encodeURIComponent(String(telegramId))}/dashboard`);
}
