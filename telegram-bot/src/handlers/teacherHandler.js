import { getTeacherAnalytics, getUserContext } from "../services/apiService.js";
import { t } from "../utils/i18n.js";

export function registerTeacherHandlers(bot) {
  bot.action("teacher:analytics", async (ctx) => {
    await ctx.answerCbQuery();
    const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
    const lang = ctxData.language || "uz";
    if (!ctxData.linked) return ctx.reply(t(lang, "unlinkedRequired"));
    if (!["teacher", "instructor", "admin"].includes(ctxData.user?.role)) {
      return ctx.reply(t(lang, "unauthorized"));
    }

    const stats = await getTeacherAnalytics(ctx.from.id).catch(() => null);
    if (!stats) return ctx.reply(t(lang, "errorGeneric"));

    return ctx.reply(
      `${t(lang, "menu.teacherAnalytics")}:\n` +
      `Courses: ${stats.totalCourses}\n` +
      `Enrollments: ${stats.totalEnrollments}\n` +
      `Completed: ${stats.completedEnrollments} (${stats.completionRate}%)`,
    );
  });
}
