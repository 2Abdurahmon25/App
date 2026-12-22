import test from "node:test";
import assert from "node:assert/strict";
import { languages, t } from "./locales.js";

test("all supported languages have the main navigation labels", () => {
  for (const language of ["uz", "ru", "en"]) {
    for (const key of ["welcome", "connect", "courses", "progress", "quizzes", "ai", "teacher", "admin", "settings"]) {
      assert.equal(typeof languages[language][key], "string");
      assert.ok(languages[language][key].length > 0);
    }
  }
});

test("translation helper falls back to English", () => {
  assert.equal(t("unknown", "welcome"), languages.en.welcome);
});
