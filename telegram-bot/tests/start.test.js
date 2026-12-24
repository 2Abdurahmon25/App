import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { handleStart } from "../src/commands/start.js";

describe("start command", () => {
  it("replies with language selection when unlinked and no payload", async () => {
    const replies = [];
    const ctx = {
      from: { id: 12345, username: "testuser" },
      startPayload: "",
      async reply(text, extra) {
        replies.push({ text, extra });
      },
    };
    await handleStart(ctx);
    assert.equal(replies.length, 1);
    assert.ok(replies[0].extra?.reply_markup?.inline_keyboard);
  });

  it("handles invalid link_ token gracefully", async () => {
    const replies = [];
    const ctx = {
      from: { id: 12345, username: "testuser" },
      startPayload: "link_invalidtoken",
      async reply(text, extra) {
        replies.push({ text, extra });
      },
    };
    await handleStart(ctx);
    assert.equal(replies.length, 1);
    assert.ok(replies[0].text.length > 0);
  });
});
