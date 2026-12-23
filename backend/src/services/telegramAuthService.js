import crypto from "node:crypto";

export function hashLinkToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

export function generateLinkToken() {
  return crypto.randomBytes(24).toString("hex");
}

export function verifyBotSecret(providedSecret) {
  const expected = process.env.TELEGRAM_BOT_SECRET || "";
  if (!expected || !providedSecret) return false;
  const a = Buffer.from(String(providedSecret));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verify Telegram Web App initData using HMAC-SHA256 as specified by Telegram:
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function verifyTelegramWebAppInitData(initData, botToken = process.env.TELEGRAM_BOT_TOKEN) {
  if (!initData || !botToken) return { valid: false, user: null };
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) return { valid: false, user: null };

    const authDate = Number(params.get("auth_date") || 0);
    const nowSeconds = Math.floor(Date.now() / 1000);
    // Reject initData older than 24 hours
    if (!authDate || nowSeconds - authDate > 86400) {
      return { valid: false, user: null };
    }

    params.delete("hash");
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join("\n");

    const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
    const calculatedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

    const a = Buffer.from(calculatedHash, "hex");
    const b = Buffer.from(hash, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, user: null };
    }

    const userRaw = params.get("user");
    const user = userRaw ? JSON.parse(userRaw) : null;
    if (!user || !user.id) {
      return { valid: false, user: null };
    }

    return { valid: true, user };
  } catch {
    return { valid: false, user: null };
  }
}
