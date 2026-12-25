import { getAdminDashboard, getUserContext } from "../services/apiService.js";
import { navigationKeyboard } from "../keyboards/mainKeyboard.js";
import { t } from "../utils/i18n.js";
import { getWebUrl, safeEditOrReply } from "../utils/ui.js";

async function loadAdminContext(ctx) {
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
  const lang = ctxData.language || "uz";
  if (!ctxData.linked) {
    await safeEditOrReply(ctx, t(lang, "unlinkedRequired"));
    return null;
  }
  if (ctxData.user?.role !== "admin") {
    await safeEditOrReply(ctx, t(lang, "unauthorized"), navigationKeyboard(lang));
    return null;
  }
  return { ctxData, lang };
}

export function registerAdminHandlers(bot) {
  bot.action("admin:dashboard", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadAdminContext(ctx);
    if (!state) return;
    const { lang } = state;

    const stats = await getAdminDashboard(ctx.from.id).catch(() => null);
    if (!stats) {
      return safeEditOrReply(ctx, t(lang, "errorGeneric"), navigationKeyboard(lang, { refreshAction: "admin:dashboard" }));
    }

    const webUrl = getWebUrl();
    return safeEditOrReply(
      ctx,
      `🛠 ${t(lang, "menu.adminDashboard")}\n\n` +
        `Linked Accounts: ${stats.linkedAccounts}\n` +
        `Active Bot Users: ${stats.activeBotUsers}\n` +
        `Students: ${stats.totalStudents}\n` +
        `Teachers: ${stats.totalTeachers}\n` +
        `Notifications: ${stats.totalNotifications}`,
      navigationKeyboard(lang, { refreshAction: "admin:dashboard", webUrl: `${webUrl}/admin` }),
    );
  });

  bot.action("admin:users", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadAdminContext(ctx);
    if (!state) return;
    const { lang } = state;

    const stats = await getAdminDashboard(ctx.from.id).catch(() => null);
    if (!stats) {
      return safeEditOrReply(ctx, t(lang, "errorGeneric"), navigationKeyboard(lang, { refreshAction: "admin:users" }));
    }

    return safeEditOrReply(
      ctx,
      `🔗 ${t(lang, "menu.adminUsers")}\n\n` +
        `Linked Accounts: ${stats.linkedAccounts}\n` +
        `Active Bot Users: ${stats.activeBotUsers}`,
      navigationKeyboard(lang, { refreshAction: "admin:users" }),
    );
  });

  bot.action("admin:controls", async (ctx) => {
    await ctx.answerCbQuery();
    const state = await loadAdminContext(ctx);
    if (!state) return;
    const { lang } = state;

    return safeEditOrReply(
      ctx,
      `⚙️ ${t(lang, "menu.adminControls")}\n\nBot status: Online\nMode: Long polling`,
      navigationKeyboard(lang),
    );
  });
}
