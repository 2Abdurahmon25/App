import assert from "node:assert/strict";
import test from "node:test";
import { parseSandboxMessage, SANDBOX_MESSAGE_TYPE } from "./sandboxMessage.js";

test("parseSandboxMessage accepts valid sandbox console messages matching channel", () => {
  const result = parseSandboxMessage(
    {
      data: {
        type: SANDBOX_MESSAGE_TYPE,
        channel: "sb-1",
        level: "log",
        text: "Hello Academia",
      },
    },
    "sb-1",
  );
  assert.deepEqual(result, { level: "log", text: "Hello Academia" });
});

test("parseSandboxMessage rejects messages with wrong type or channel", () => {
  assert.equal(
    parseSandboxMessage({ data: { type: "other", channel: "sb-1", text: "hi" } }, "sb-1"),
    null,
  );
  assert.equal(
    parseSandboxMessage(
      { data: { type: SANDBOX_MESSAGE_TYPE, channel: "sb-2", text: "hi" } },
      "sb-1",
    ),
    null,
  );
});

test("parseSandboxMessage normalizes unknown levels to log and truncates long text", () => {
  const longText = "a".repeat(2500);
  const result = parseSandboxMessage(
    {
      data: {
        type: SANDBOX_MESSAGE_TYPE,
        channel: "sb-1",
        level: "debug",
        text: longText,
      },
    },
    "sb-1",
  );
  assert.equal(result.level, "log");
  assert.equal(result.text.length, 2000);
});
