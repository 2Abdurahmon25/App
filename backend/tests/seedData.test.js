import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { getSeedItems, SEED_CATEGORIES } from "../scripts/seedData/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, "../../src/locales");

test("seedData catalog contains at least 120 unique courses", () => {
  const items = getSeedItems();
  assert.ok(items.length >= 120, `Expected >= 120 courses, got ${items.length}`);
  const ids = new Set();
  const titles = new Set();
  for (const { course } of items) {
    assert.match(course._id, /^[a-f0-9]{24}$/);
    assert.equal(ids.has(course._id), false, `Duplicate course _id: ${course._id}`);
    ids.add(course._id);

    assert.equal(titles.has(course.title), false, `Duplicate course title: ${course.title}`);
    titles.add(course.title);
  }
});

test("every seeded course has >= 2 modules, >= 1 freePreview lesson, and >= 1 quiz with hints", () => {
  const items = getSeedItems();
  for (const { course, quiz } of items) {
    assert.ok(course.curriculum.length >= 2, `${course.title} has < 2 modules`);
    assert.equal(course.curriculum[0].lessons[0].freePreview, true);
    assert.equal(quiz.course, course._id);
    assert.ok(quiz.questions.length >= 3, `${course.title} quiz has < 3 questions`);
    for (const q of quiz.questions) {
      assert.equal(typeof q.hint, "string");
      assert.ok(q.hint.trim().length > 0, `Missing hint in ${course.title}`);
    }
  }
});

test("all 10 seeded categories have localization keys in en, ru, and uz", () => {
  const expectedKeys = [
    "course.category.languages",
    "course.category.softwareIt",
    "course.category.mathematics",
    "course.category.chessStrategy",
    "course.category.sciencesExamPrep",
    "course.category.businessFinance",
    "course.category.designCreativity",
    "course.category.worldHumanities",
    "course.category.thinkingStudy",
    "course.category.careerEveryday",
  ];
  assert.equal(SEED_CATEGORIES.length, 10);

  for (const lang of ["en", "ru", "uz"]) {
    const json = JSON.parse(readFileSync(path.join(localesDir, `${lang}.json`), "utf8").replace(/^\uFEFF/, ""));
    for (const key of expectedKeys) {
      assert.equal(typeof json[key], "string", `Missing ${key} in ${lang}.json`);
      assert.ok(json[key].trim().length > 0, `Empty ${key} in ${lang}.json`);
    }
  }
});
