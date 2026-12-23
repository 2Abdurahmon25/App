import { Markup } from "telegraf";
import { getStudentCertificates, getStudentCourses, getUserContext } from "../services/apiService.js";
import { t } from "../utils/i18n.js";

const WEB_URL = (process.env.ACADEMIA_WEB_URL || "http://localhost:5173").replace(/\/+$/, "");

export function registerStudentHandlers(bot) {
  bot.action("student:courses", async (ctx) => {
    await ctx.answerCbQuery();
    const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
    const lang = ctxData.language || "uz";
    if (!ctxData.linked) return ctx.reply(t(lang, "unlinkedRequired"));

    const { courses = [] } = await getStudentCourses(ctx.from.id).catch(() => ({ courses: [] }));
    if (courses.length === 0) {
      return ctx.reply(`${t(lang, "menu.myCourses")}: 0`);
    }
    const lines = courses.map((c, i) => `${i + 1}. ${c.title} — ${c.progressPercent}%`);
    return ctx.reply(
      `${t(lang, "menu.myCourses")}:\n\n${lines.join("\n")}`,
      Markup.inlineKeyboard([[Markup.button.url("Academia", `${WEB_URL}/courses`)]]),
    );
  });

  bot.action("student:progress", async (ctx) => {
    await ctx.answerCbQuery();
    const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
    const lang = ctxData.language || "uz";
    if (!ctxData.linked) return ctx.reply(t(lang, "unlinkedRequired"));

    const { courses = [] } = await getStudentCourses(ctx.from.id).catch(() => ({ courses: [] }));
    const avg = courses.length
      ? Math.round(courses.reduce((s, c) => s + (c.progressPercent || 0), 0) / courses.length)
      : 0;
    return ctx.reply(`${t(lang, "menu.myProgress")}: ${avg}% (${courses.length})`);
  });

  bot.action("student:certificates", async (ctx) => {
    await ctx.answerCbQuery();
    const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
    const lang = ctxData.language || "uz";
    if (!ctxData.linked) return ctx.reply(t(lang, "unlinkedRequired"));

    const { certificates = [] } = await getStudentCertificates(ctx.from.id).catch(() => ({ certificates: [] }));
    if (certificates.length === 0) {
      return ctx.reply(`${t(lang, "menu.certificates")}: 0`);
    }
    const lines = certificates.map((c, i) => `${i + 1}. ${c.courseTitle} — ${WEB_URL}/verify/${c.code}`);
    return ctx.reply(`${t(lang, "menu.certificates")}:\n\n${lines.join("\n")}`);
  });

  bot.action("menu:account", async (ctx) => {
    await ctx.answerCbQuery();
    const ctxData = await getUserContext(ctx.from.id).catch(() => ({ linked: false, language: "uz" }));
    const lang = ctxData.language || "uz";
    if (!ctxData.linked) return ctx.reply(t(lang, "unlinkedRequired"));
    return ctx.reply(
      `${t(lang, "menu.account")}:\n${ctxData.user?.name} (${ctxData.user?.role})\nSparks: ${ctxData.user?.sparksBalance || 0}`,
    );
  });
}
