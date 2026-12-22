import Telegraf from "telegraf";
import { Markup } from "telegraf";
import dotenv from "dotenv";
dotenv.config();

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

bot.start((ctx) => ctx.reply(
    Markup.inlineKeyboard([
        Markup.button("O'zbek tili", "uz"),
        Markup.button("Русский язык", "ru"),
        Markup.button("English", "en")
    ])
));         