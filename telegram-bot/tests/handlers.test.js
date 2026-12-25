import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { registerStudentHandlers } from "../src/handlers/studentHandler.js";
import { registerTeacherHandlers } from "../src/handlers/teacherHandler.js";
import { registerAdminHandlers } from "../src/handlers/adminHandler.js";

function createMockBot() {
  const actions = new Map();
  return {
    actions,
    action(name, fn) {
      actions.set(name, fn);
    },
  };
}

describe("bot handlers", () => {
  it("registers all student, teacher, and admin actions", () => {
    const bot = createMockBot();
    registerStudentHandlers(bot);
    registerTeacherHandlers(bot);
    registerAdminHandlers(bot);

    for (const key of [
      "student:courses",
      "student:progress",
      "student:certificates",
      "student:quizzes",
      "student:results",
      "student:announcements",
      "student:achievements",
      "student:reminders",
      "student:reminders:toggle",
      "menu:account",
      "teacher:analytics",
      "teacher:students",
      "admin:dashboard",
      "admin:users",
      "admin:controls",
    ]) {
      assert.ok(bot.actions.has(key), `Missing action ${key}`);
    }
  });

  it("prompts unlinked user on student:courses", async () => {
    const bot = createMockBot();
    registerStudentHandlers(bot);
    const replies = [];
    const handler = bot.actions.get("student:courses");
    await handler({
      from: { id: 999 },
      async answerCbQuery() {},
      async reply(text) {
        replies.push(text);
      },
    });
    assert.equal(replies.length, 1);
    assert.ok(replies[0].includes("/start"));
  });
});
