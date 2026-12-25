import { getTeacherAnalytics, getUserContext } from "../services/apiService.js";
import { navigationKeyboard } from "../keyboards/mainKeyboard.js";
import { t } from "../utils/i18n.js";
import { getWebUrl, safeEditOrReply } from "../utils/ui.js";

async function loadTeacherContext(ctx) {
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
  const lang = ctxData.language || "uz";
  if (!ctxData.linked) {
    await safeEditOrReply(ctx, t(lang, "unlinkedRequired"));
    return null;
  }
  if (!["teacher", "instructor", "admin"].includes(ctxData.user?.role)) {
    await safeEditOrReply(ctx, t(lang, "unauthorized"), navigationKeyboard(lang));
    return null;
  }
  return { ctxData, lang };
}

export function registerTeacherHandlers(bot) {
  bot.action("teacher:analytics", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadTeacherContext(ctx);
    if (!state) return;
    const { lang } = state;

    const stats = await getTeacherAnalytics(ctx.from.id).catch(() => null);
    if (!stats) {
      return safeEditOrReply(ctx, t(lang, "errorGeneric"), navigationKeyboard(lang, { refreshAction: "teacher:analytics" }));
    }

    const webUrl = getWebUrl();
    return safeEditOrReply(
      ctx,
      `📊 ${t(lang, "menu.teacherAnalytics")}\n\n` +
        `Courses: ${stats.totalCourses}\n` +
        `Enrollments: ${stats.totalEnrollments}\n` +
        `Completed: ${stats.completedEnrollments} (${stats.completionRate}%)`,
      navigationKeyboard(lang, { refreshAction: "teacher:analytics", webUrl: `${webUrl}/teacher` }),
    );
  });

  bot.action("teacher:students", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadTeacherContext(ctx);
    if (!state) return;
    const { lang } = state;

    const stats = await getTeacherAnalytics(ctx.from.id).catch(() => null);
    if (!stats) {
      return safeEditOrReply(ctx, t(lang, "errorGeneric"), navigationKeyboard(lang, { refreshAction: "teacher:students" }));
    }

    const webUrl = getWebUrl();
    return safeEditOrReply(
      ctx,
      `👥 ${t(lang, "menu.teacherStudents")}\n\n` +
        `Total Enrollments: ${stats.totalEnrollments}\n` +
        `Completed: ${stats.completedEnrollments}\n` +
        `Completion Rate: ${stats.completionRate}%`,
      navigationKeyboard(lang, { refreshAction: "teacher:students", webUrl: `${webUrl}/teacher` }),
    );
  });
}
