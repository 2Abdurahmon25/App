import { Markup } from "telegraf";
import { t } from "../utils/i18n.js";

export function navigationKeyboard(lang, { refreshAction, webUrl, webLabel } = {}) {
  const rows = [];
  if (webUrl) {
    rows.push([Markup.button.url(webLabel || t(lang, "openInAcademia"), webUrl)]);
  }
  const bottomRow = [];
  if (refreshAction) {
    bottomRow.push(Markup.button.callback(`🔄 ${t(lang, "refresh")}`, refreshAction));
  }
  bottomRow.push(Markup.button.callback(`🏠 ${t(lang, "home")}`, "menu:home"));
  rows.push(bottomRow);
  return Markup.inlineKeyboard(rows);
}

export function remindersKeyboard(lang, enabled) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(
        enabled ? `🔕 ${t(lang, "remindersToggleOff")}` : `🔔 ${t(lang, "remindersToggleOn")}`,
        "student:reminders:toggle",
      ),
    ],
    [Markup.button.callback(`🏠 ${t(lang, "home")}`, "menu:home")],
  ]);
}

export function languageKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("O'zbek tili", "lang:uz"),
      Markup.button.callback("Русский язык", "lang:ru"),
      Markup.button.callback("English", "lang:en"),
    ],
  ]);
}

export function roleMainKeyboard(lang, role) {
  if (role === "admin") {
    return Markup.inlineKeyboard([
      [Markup.button.callback(t(lang, "menu.adminDashboard"), "admin:dashboard")],
      [
        Markup.button.callback(t(lang, "menu.adminUsers"), "admin:users"),
        Markup.button.callback(t(lang, "menu.adminControls"), "admin:controls"),
      ],
      [
        Markup.button.callback(t(lang, "menu.language"), "menu:language"),
        Markup.button.callback(t(lang, "menu.help"), "menu:help"),
      ],
    ]);
  }

  if (role === "teacher" || role === "instructor") {
    return Markup.inlineKeyboard([
      [
        Markup.button.callback(t(lang, "menu.teacherAnalytics"), "teacher:analytics"),
        Markup.button.callback(t(lang, "menu.teacherStudents"), "teacher:students"),
      ],
      [
        Markup.button.callback(t(lang, "menu.announcements"), "student:announcements"),
        Markup.button.callback(t(lang, "menu.account"), "menu:account"),
      ],
      [
        Markup.button.callback(t(lang, "menu.language"), "menu:language"),
        Markup.button.callback(t(lang, "menu.help"), "menu:help"),
      ],
    ]);
  }

  // Student menu
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(t(lang, "menu.myCourses"), "student:courses"),
      Markup.button.callback(t(lang, "menu.myProgress"), "student:progress"),
    ],
    [
      Markup.button.callback(t(lang, "menu.myQuizzes"), "student:quizzes"),
      Markup.button.callback(t(lang, "menu.quizResults"), "student:results"),
    ],
    [
      Markup.button.callback(t(lang, "menu.announcements"), "student:announcements"),
      Markup.button.callback(t(lang, "menu.certificates"), "student:certificates"),
    ],
    [
      Markup.button.callback(t(lang, "menu.achievements"), "student:achievements"),
      Markup.button.callback(t(lang, "menu.reminders"), "student:reminders"),
    ],
    [
      Markup.button.callback(t(lang, "menu.account"), "menu:account"),
      Markup.button.callback(t(lang, "menu.language"), "menu:language"),
    ],
    [Markup.button.callback(t(lang, "menu.help"), "menu:help")],
  ]);
}
