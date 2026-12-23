import { completeAccountLink, getUserContext } from "../services/apiService.js";
import { languageKeyboard, roleMainKeyboard } from "../keyboards/mainKeyboard.js";
import { t } from "../utils/i18n.js";

export async function handleStart(ctx) {
  const telegramId = ctx.from?.id;
  const telegramUsername = ctx.from?.username || "";
  const startPayload = ctx.startPayload || "";

  if (startPayload.startsWith("link_")) {
    const token = startPayload.slice(5).trim();
    try {
      const result = await completeAccountLink({
        token,
        telegramId,
        telegramUsername,
      });
      const lang = result.language || "uz";
      await ctx.reply(
        t(lang, "linkSuccess", { name: result.user?.name || "Academia" }),
        roleMainKeyboard(lang, result.user?.role || "student"),
      );
      return;
    } catch {
      await ctx.reply(t("uz", "linkFailed"), languageKeyboard());
      return;
    }
  }

  try {
    const context = await getUserContext(telegramId);
    if (context.linked) {
      const lang = context.language || "uz";
      await ctx.reply(
        t(lang, "welcomeLinked", { name: context.user?.name || "Academia" }),
        roleMainKeyboard(lang, context.user?.role || "student"),
      );
      return;
    }
  } catch {
    // Fall back to language selection if backend is unreachable or user is unlinked
  }

  await ctx.reply(t("uz", "welcome"), languageKeyboard());
}
