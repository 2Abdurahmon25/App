export const SANDBOX_MESSAGE_TYPE = "academia-sandbox-console";

/**
 * Strictly validate postMessage events from a sandboxed iframe (origin "null" or opaque).
 * @param {MessageEvent} event
 * @param {string} expectedChannel
 * @returns {{ level: "log" | "warn" | "error", text: string } | null}
 */
export function parseSandboxMessage(event, expectedChannel) {
  if (!event || !event.data || typeof event.data !== "object") return null;
  if (event.data.type !== SANDBOX_MESSAGE_TYPE) return null;
  if (typeof expectedChannel === "string" && event.data.channel !== expectedChannel) return null;

  const level = ["log", "warn", "error"].includes(event.data.level)
    ? event.data.level
    : "log";
  const text = typeof event.data.text === "string" ? event.data.text.slice(0, 2000) : "";
  if (!text) return null;

  return { level, text };
}
