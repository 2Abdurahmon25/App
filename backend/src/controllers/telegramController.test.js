import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  authenticateMiniApp,
  completeTelegramLink,
  getBotAdminDashboard,
  getBotTeacherAnalytics,
  updateBotLanguage,
  updateBotReminders,
} from "./telegramController.js";

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

describe("telegramController security & validation", () => {
  it("rejects bot endpoints without valid X-Telegram-Bot-Secret", async () => {
    const req = { headers: {}, params: { telegramId: "123" }, body: {} };
    for (const fn of [
      completeTelegramLink,
      updateBotLanguage,
      updateBotReminders,
      getBotTeacherAnalytics,
      getBotAdminDashboard,
    ]) {
      const res = mockRes();
      await fn(req, res, () => {});
      assert.equal(res.statusCode, 401);
    }
  });

  it("rejects Mini App auth with invalid initData", async () => {
    const req = { body: { initData: "tampered=1&hash=0000" } };
    const res = mockRes();
    await authenticateMiniApp(req, res, () => {});
    assert.equal(res.statusCode, 401);
  });
});
