import {
  getStudentCertificates,
  getStudentCourses,
  getUserContext,
  updateReminders,
} from "../services/apiService.js";
import { navigationKeyboard, remindersKeyboard } from "../keyboards/mainKeyboard.js";
import { t } from "../utils/i18n.js";
import { formatProgressBar, getWebUrl, safeEditOrReply } from "../utils/ui.js";

async function loadLinkedContext(ctx) {
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
  const lang = ctxData.language || "uz";
  if (!ctxData.linked) {
    await safeEditOrReply(ctx, t(lang, "unlinkedRequired"));
    return null;
  }
  return { ctxData, lang };
}

export function registerStudentHandlers(bot) {
  bot.action("student:courses", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { lang } = state;

    const { courses = [] } = await getStudentCourses(ctx.from.id).catch(() => ({ courses: [] }));
    const webUrl = getWebUrl();
    if (courses.length === 0) {
      return safeEditOrReply(
        ctx,
        `📚 ${t(lang, "menu.myCourses")}\n\n${t(lang, "emptyCourses")}`,
        navigationKeyboard(lang, { refreshAction: "student:courses", webUrl: `${webUrl}/courses` }),
      );
    }

    const lines = courses.map(
      (c, i) => `${i + 1}. ${c.title}\n   ${formatProgressBar(c.progressPercent)}`,
    );
    return safeEditOrReply(
      ctx,
      `📚 ${t(lang, "menu.myCourses")} (${courses.length}):\n\n${lines.join("\n\n")}`,
      navigationKeyboard(lang, { refreshAction: "student:courses", webUrl: `${webUrl}/courses` }),
    );
  });

  bot.action("student:progress", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { lang } = state;

    const { courses = [] } = await getStudentCourses(ctx.from.id).catch(() => ({ courses: [] }));
    const avg = courses.length
      ? Math.round(courses.reduce((s, c) => s + (c.progressPercent || 0), 0) / courses.length)
      : 0;
    const webUrl = getWebUrl();
    return safeEditOrReply(
      ctx,
      `📊 ${t(lang, "menu.myProgress")}\n\n${formatProgressBar(avg)}\nCourses: ${courses.length}`,
      navigationKeyboard(lang, { refreshAction: "student:progress", webUrl: `${webUrl}/dashboard` }),
    );
  });

  bot.action("student:certificates", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { lang } = state;

    const { certificates = [] } = await getStudentCertificates(ctx.from.id).catch(() => ({ certificates: [] }));
    const webUrl = getWebUrl();
    if (certificates.length === 0) {
      return safeEditOrReply(
        ctx,
        `🎓 ${t(lang, "menu.certificates")}\n\n${t(lang, "emptyCertificates")}`,
        navigationKeyboard(lang, { refreshAction: "student:certificates", webUrl: `${webUrl}/certificates` }),
      );
    }
    const lines = certificates.map((c, i) => `${i + 1}. ${c.courseTitle}\n   ${webUrl}/verify/${c.code}`);
    return safeEditOrReply(
      ctx,
      `🎓 ${t(lang, "menu.certificates")} (${certificates.length}):\n\n${lines.join("\n\n")}`,
      navigationKeyboard(lang, { refreshAction: "student:certificates", webUrl: `${webUrl}/certificates` }),
    );
  });

  bot.action("student:quizzes", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { lang } = state;
    const webUrl = getWebUrl();
    return safeEditOrReply(
      ctx,
      `📝 ${t(lang, "menu.myQuizzes")}\n\nView and take your course quizzes in Academia LMS.`,
      navigationKeyboard(lang, { webUrl: `${webUrl}/courses` }),
    );
  });

  bot.action("student:results", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { lang } = state;
    const webUrl = getWebUrl();
    return safeEditOrReply(
      ctx,
      `📈 ${t(lang, "menu.quizResults")}\n\nCheck your detailed quiz scores and history in Academia LMS.`,
      navigationKeyboard(lang, { webUrl: `${webUrl}/dashboard` }),
    );
  });

  bot.action("student:announcements", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { lang } = state;
    const webUrl = getWebUrl();
    return safeEditOrReply(
      ctx,
      `📢 ${t(lang, "menu.announcements")}\n\nView the latest course and platform announcements in Academia LMS.`,
      navigationKeyboard(lang, { webUrl: `${webUrl}/notifications` }),
    );
  });

  bot.action("student:achievements", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { ctxData, lang } = state;
    const webUrl = getWebUrl();
    return safeEditOrReply(
      ctx,
      `🏆 ${t(lang, "menu.achievements")}\n\nSparks: ${ctxData.user?.sparksBalance || 0}`,
      navigationKeyboard(lang, { refreshAction: "student:achievements", webUrl: `${webUrl}/rewards` }),
    );
  });

  bot.action("student:reminders", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { ctxData, lang } = state;
    const enabled = Boolean(ctxData.reminderPreferences?.enabled);
    return safeEditOrReply(
      ctx,
      `🔔 ${t(lang, "menu.reminders")}\n\n${enabled ? t(lang, "remindersOn") : t(lang, "remindersOff")}`,
      remindersKeyboard(lang, enabled),
    );
  });

  bot.action("student:reminders:toggle", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { ctxData, lang } = state;
    const nextEnabled = !Boolean(ctxData.reminderPreferences?.enabled);
    const updated = await updateReminders(ctx.from.id, {
      ...(ctxData.reminderPreferences || {}),
      enabled: nextEnabled,
    }).catch(() => null);
    if (!updated) {
      return safeEditOrReply(ctx, t(lang, "errorGeneric"), navigationKeyboard(lang));
    }
    return safeEditOrReply(
      ctx,
      `🔔 ${t(lang, "menu.reminders")}\n\n${nextEnabled ? t(lang, "remindersOn") : t(lang, "remindersOff")}`,
      remindersKeyboard(lang, nextEnabled),
    );
  });

  bot.action("menu:account", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadLinkedContext(ctx);
    if (!state) return;
    const { ctxData, lang } = state;
    const webUrl = getWebUrl();
    return safeEditOrReply(
      ctx,
      `👤 ${t(lang, "menu.account")}\n\n` +
        `Name: ${ctxData.user?.name || "Academia"}\n` +
        `Role: ${ctxData.user?.role || "student"}\n` +
        `Sparks: ${ctxData.user?.sparksBalance || 0}\n` +
        `Language: ${lang.toUpperCase()}`,
      navigationKeyboard(lang, { refreshAction: "menu:account", webUrl: `${webUrl}/settings` }),
    );
  });
}
