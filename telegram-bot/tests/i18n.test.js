import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SUPPORTED_LANGUAGES, t } from "../src/utils/i18n.js";

describe("telegram-bot i18n", () => {
  it("supports en, uz, and ru translations", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const welcome = t(lang, "welcome");
      assert.ok(welcome && welcome !== "welcome");
      assert.ok(t(lang, "menu.myCourses") !== "menu.myCourses");
      assert.ok(t(lang, "menu.teacherAnalytics") !== "menu.teacherAnalytics");
      assert.ok(t(lang, "menu.adminDashboard") !== "menu.adminDashboard");
    }
  });

  it("interpolates template variables", () => {
    const msg = t("en", "linkSuccess", { name: "Aziza" });
    assert.ok(msg.includes("Aziza"));
  });
});
