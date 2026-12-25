// Middleware for duplicate update protection, per-user rate limiting,
// and safe error handling without leaking secrets or passwords.

const MAX_SEEN_UPDATES = 500;
const RATE_LIMIT_WINDOW_MS = 10_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

export function createDedupeMiddleware() {
  const seen = new Set();
  const order = [];

  return async (ctx, next) => {
    const updateId = ctx.update?.update_id;
    if (typeof updateId === "number") {
      if (seen.has(updateId)) {
        return; // Duplicate Telegram update — ignore
      }
      seen.add(updateId);
      order.push(updateId);
      if (order.length > MAX_SEEN_UPDATES) {
        const oldest = order.shift();
        seen.delete(oldest);
      }
    }
    return next();
  };
}

export function createRateLimitMiddleware({
  windowMs = RATE_LIMIT_WINDOW_MS,
  maxRequests = RATE_LIMIT_MAX_REQUESTS,
} = {}) {
  const buckets = new Map();

  return async (ctx, next) => {
    const userId = ctx.from?.id;
    if (!userId) return next();

    const now = Date.now();
    const timestamps = (buckets.get(userId) || []).filter((ts) => now - ts < windowMs);
    if (timestamps.length >= maxRequests) {
      if (ctx.callbackQuery) {
        await ctx.answerCbQuery("Too many requests. Please wait a moment.").catch(() => {});
      }
      return;
    }

    timestamps.push(now);
    buckets.set(userId, timestamps);
    return next();
  };
}

export function createErrorHandler() {
  return (err, ctx) => {
    // Log only non-sensitive metadata
    const updateType = ctx?.updateType || "unknown";
    const status = err?.status || "";
    console.error(`[bot-error] type=${updateType} status=${status} message=${err?.message || err}`);
  };
}
