import { getAdminDashboard, getUserContext } from "../services/apiService.js";
import { t } from "../utils/i18n.js";

export function registerAdminHandlers(bot) {
  bot.action("admin:dashboard", async (ctx) => {
    await ctx.answerCbQuery();
    const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
    const lang = ctxData.language || "uz";
    if (!ctxData.linked) return ctx.reply(t(lang, "unlinkedRequired"));
    if (ctxData.user?.role !== "admin") {
      return ctx.reply(t(lang, "unauthorized"));
    }

    const stats = await getAdminDashboard(ctx.from.id).catch(() => null);
    if (!stats) return ctx.reply(t(lang, "errorGeneric"));

    return ctx.reply(
      `${t(lang, "menu.adminDashboard")}:\n` +
      `Linked Accounts: ${stats.linkedAccounts}\n` +
      `Active Bot Users: ${stats.activeBotUsers}\n` +
      `Students: ${stats.totalStudents}\n` +
      `Teachers: ${stats.totalTeachers}\n` +
      `Notifications: ${stats.totalNotifications}`,
    );
  });
}
