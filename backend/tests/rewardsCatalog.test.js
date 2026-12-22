import assert from "node:assert/strict";
import test from "node:test";
import { getPracticePack } from "../src/config/rewardsCatalog.js";

test("getPracticePack returns localized questions for en, uz, and ru with en fallback", () => {
  const enPack = getPracticePack("js_debug_pack", "en");
  const uzPack = getPracticePack("js_debug_pack", "uz");
  const ruPack = getPracticePack("js_debug_pack", "ru");
  const fallbackPack = getPracticePack("js_debug_pack", "fr");

  assert.ok(enPack && Array.isArray(enPack.questions) && enPack.questions.length === 3);
  assert.notEqual(enPack.questions[0].prompt, uzPack.questions[0].prompt);
  assert.notEqual(enPack.questions[0].prompt, ruPack.questions[0].prompt);
  assert.equal(fallbackPack.questions[0].prompt, enPack.questions[0].prompt);
  assert.equal(getPracticePack("nonexistent_pack", "en"), null);
});
