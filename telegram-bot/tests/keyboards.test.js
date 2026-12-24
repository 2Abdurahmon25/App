import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { languageKeyboard, roleMainKeyboard } from "../src/keyboards/mainKeyboard.js";

describe("mainKeyboard", () => {
  it("renders languageKeyboard with uz, ru, en callbacks", () => {
    const kb = languageKeyboard();
    const callbacks = kb.reply_markup.inline_keyboard.flat().map((b) => b.callback_data);
    assert.deepEqual(callbacks, ["lang:uz", "lang:ru", "lang:en"]);
  });

  it("renders student menu with student actions", () => {
    const kb = roleMainKeyboard("en", "student");
    const callbacks = kb.reply_markup.inline_keyboard.flat().map((b) => b.callback_data);
    assert.ok(callbacks.includes("student:courses"));
    assert.ok(callbacks.includes("student:progress"));
    assert.ok(callbacks.includes("student:certificates"));
    assert.ok(!callbacks.includes("admin:dashboard"));
  });

  it("renders teacher menu with view-only teacher actions", () => {
    const kb = roleMainKeyboard("uz", "teacher");
    const callbacks = kb.reply_markup.inline_keyboard.flat().map((b) => b.callback_data);
    assert.ok(callbacks.includes("teacher:analytics"));
    assert.ok(!callbacks.includes("admin:dashboard"));
  });

  it("renders admin menu with admin actions", () => {
    const kb = roleMainKeyboard("ru", "admin");
    const callbacks = kb.reply_markup.inline_keyboard.flat().map((b) => b.callback_data);
    assert.ok(callbacks.includes("admin:dashboard"));
    assert.ok(callbacks.includes("admin:users"));
  });
});
