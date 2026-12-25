import { loginAndLink } from "../services/apiService.js";
import { roleMainKeyboard } from "../keyboards/mainKeyboard.js";
import { t } from "../utils/i18n.js";

// In-memory login flow state keyed by telegramId:
// { step: "email" | "password", email?: string }
const loginSessions = new Map();

const LOGIN_PROMPT = [
  "🔐 *Connect Your Academia Account*",
  "",
  "Sign in with the same email and password you use on the Academia website. This will link your Telegram account so you can access your courses, quizzes, progress, and reminders here.",
  "",
  "*How it works:*",
  "1️⃣ Enter your Academia email address",
  "2️⃣ Enter your password _(deleted immediately for security)_",
  "",
  "Don't have an account yet? Sign up on the Academia website first, or link from *Settings → Link Telegram*.",
  "",
  "Send /cancel anytime to stop.",
  "",
  "*Step 1 of 2:* Please enter your email address:",
].join("\n");

export function registerAuthHandlers(bot) {
  bot.command("login", async (ctx) => {
    const telegramId = ctx.from?.id;
    loginSessions.set(telegramId, { step: "email" });
    await ctx.reply(LOGIN_PROMPT, { parse_mode: "Markdown" });
  });

  bot.action("menu:login", async (ctx) => {
    await ctx.answerCbQuery();
    const telegramId = ctx.from?.id;
    loginSessions.set(telegramId, { step: "email" });
    await ctx.reply(LOGIN_PROMPT, { parse_mode: "Markdown" });
  });

  bot.command("cancel", async (ctx) => {
    const telegramId = ctx.from?.id;
    if (loginSessions.delete(telegramId)) {
      await ctx.reply("Login cancelled.");
    } else {
      await ctx.reply("Nothing to cancel.");
    }
  });

  bot.on("text", async (ctx, next) => {
    const telegramId = ctx.from?.id;
    const session = loginSessions.get(telegramId);
    if (!session) return next();

    const text = (ctx.message?.text || "").trim();
    if (text.startsWith("/")) {
      return next();
    }

    if (session.step === "email") {
      if (!text.includes("@")) {
        await ctx.reply("That doesn't look like a valid email. Please try again (or /cancel):");
        return;
      }
      session.email = text.toLowerCase();
      session.step = "password";
      loginSessions.set(telegramId, session);
      await ctx.reply(
        `✅ Email saved: *${session.email}*\n\n*Step 2 of 2:* Please enter your Academia password.\n_(Your password message will be deleted right away for your security. Send /cancel to abort.)_`,
        { parse_mode: "Markdown" },
      );
      return;
    }

    if (session.step === "password") {
      // Best-effort delete of the password message
      await ctx.deleteMessage().catch(() => {});

      const email = session.email;
      loginSessions.delete(telegramId);

      try {
        const result = await loginAndLink({
          email,
          password: text,
          telegramId,
          telegramUsername: ctx.from?.username || "",
        });
        const lang = result.language || "en";
        await ctx.reply(
          t(lang, "linkSuccess", { name: result.user?.name || "Academia" }),
          roleMainKeyboard(lang, result.user?.role || "student"),
        );
      } catch (err) {
        const msg =
          err.status === 401
            ? err.message === "Unauthorized bot request."
              ? "Bot authentication failed (TELEGRAM_BOT_SECRET mismatch). Please check backend.env and restart both servers."
              : "Invalid email or password. Use /login to try again."
            : err.status === 409
              ? "This Telegram account is already linked to another Academia user."
              : `Could not sign in right now (${err.message || "network error"}). Please make sure the backend is running and try /login again.`;
        await ctx.reply(msg);
      }
    }
  });
}
