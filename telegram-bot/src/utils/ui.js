export function getWebUrl() {
  return (process.env.ACADEMIA_WEB_URL || "http://localhost:5173").replace(/\/+$/, "");
}

export function formatProgressBar(percent = 0, width = 10) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
  const filled = Math.round((clamped / 100) * width);
  return `${"█".repeat(filled)}${"░".repeat(width - filled)} ${clamped}%`;
}

export async function safeEditOrReply(ctx, text, extra = {}) {
  if (ctx.callbackQuery && typeof ctx.editMessageText === "function") {
    try {
      return await ctx.editMessageText(text, extra);
    } catch (err) {
      const msg = String(err?.message || "");
      if (msg.includes("message is not modified")) {
        return null;
      }
      // Fallback to replying with a new message
    }
  }
  return ctx.reply(text, extra);
}
