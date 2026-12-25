import dotenv from "dotenv";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../backend.env") });
dotenv.config();
import { Telegraf } from "telegraf";
import { handleStart } from "./commands/start.js";
import { registerAuthHandlers } from "./handlers/authHandler.js";
import { registerAdminHandlers } from "./handlers/adminHandler.js";
import { registerStudentHandlers } from "./handlers/studentHandler.js";
import { registerTeacherHandlers } from "./handlers/teacherHandler.js";
import { languageKeyboard, navigationKeyboard, roleMainKeyboard } from "./keyboards/mainKeyboard.js";
import {
  createDedupeMiddleware,
  createErrorHandler,
  createRateLimitMiddleware,
} from "./middleware/guard.js";
import { getUserContext, updateLanguage } from "./services/apiService.js";
import { t } from "./utils/i18n.js";
import { safeEditOrReply } from "./utils/ui.js";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is required.");
  process.exit(1);
}

const bot = new Telegraf(token);

bot.catch(createErrorHandler());
bot.use(createDedupeMiddleware());
bot.use(createRateLimitMiddleware());

bot.start(handleStart);
registerAuthHandlers(bot);
registerStudentHandlers(bot);
registerTeacherHandlers(bot);
registerAdminHandlers(bot);

bot.command("help", async (ctx) => {
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
  await ctx.reply(t(ctxData.language || "uz", "helpText"));
});

bot.command("language", async (ctx) => {
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
  await ctx.reply(t(ctxData.language || "uz", "welcome"), languageKeyboard());
});

bot.command("menu", async (ctx) => {
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
  const lang = ctxData.language || "uz";
  if (!ctxData.linked) {
    await ctx.reply(t(lang, "unlinkedRequired"));
    return;
  }
  await ctx.reply(
    t(lang, "welcomeLinked", { name: ctxData.user?.name || "Academia" }),
    roleMainKeyboard(lang, ctxData.user?.role || "student"),
  );
});

bot.action(/^lang:(en|uz|ru)$/, async (ctx) => {
  const lang = ctx.match[1];
  await ctx.answerCbQuery();
  await updateLanguage(ctx.from.id, lang).catch(() => null);
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false }));
  if (ctxData.linked) {
    await ctx.editMessageText(
      `${t(lang, "languageUpdated")}\n\n${t(lang, "welcomeLinked", { name: ctxData.user?.name || "Academia" })}`,
      roleMainKeyboard(lang, ctxData.user?.role || "student"),
    );
  } else {
    await ctx.editMessageText(`${t(lang, "languageUpdated")}\n\n${t(lang, "linkPrompt")}`);
  }
});

bot.action("menu:home", async (ctx) => {
  await ctx.answerCbQuery();
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
  const lang = ctxData.language || "uz";
  if (!ctxData.linked) {
    await safeEditOrReply(ctx, t(lang, "unlinkedRequired"), languageKeyboard());
    return;
  }
  await safeEditOrReply(
    ctx,
    t(lang, "welcomeLinked", { name: ctxData.user?.name || "Academia" }),
    roleMainKeyboard(lang, ctxData.user?.role || "student"),
  );
});

bot.action("menu:language", async (ctx) => {
  await ctx.answerCbQuery();
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ language: "uz" }));
  await safeEditOrReply(ctx, t(ctxData.language || "uz", "welcome"), languageKeyboard());
});

bot.action("menu:help", async (ctx) => {
  await ctx.answerCbQuery();
  const ctxData = await getUserContext(ctx.from.id).catch(() => ({ language: "uz" }));
  const lang = ctxData.language || "uz";
  await safeEditOrReply(ctx, t(lang, "helpText"), navigationKeyboard(lang));
});

bot.on("text", async (ctx) => {
  const text = (ctx.message?.text || "").trim();
  if (text.startsWith("/")) {
    const ctxData = await getUserContext(ctx.from.id).catch(() => ({ language: "uz" }));
    await ctx.reply(t(ctxData.language || "uz", "unknownCommand"));
  }
});

const port = Number(process.env.PORT);
if (port) {
  http
    .createServer((req, res) => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("Academia Telegram Bot is running.\n");
    })
    .listen(port, () => {
      console.log(`Health check server listening on port ${port}.`);
    });
}

bot.launch().then(() => {
  console.log("Academia Telegram Bot is running.");
});

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
