import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createDedupeMiddleware, createRateLimitMiddleware } from "../src/middleware/guard.js";
import { formatProgressBar } from "../src/utils/ui.js";

describe("guard middleware", () => {
  it("drops duplicate update_id", async () => {
    const dedupe = createDedupeMiddleware();
    let calls = 0;
    const next = async () => { calls += 1; };

    await dedupe({ update: { update_id: 42 } }, next);
    await dedupe({ update: { update_id: 42 } }, next);
    await dedupe({ update: { update_id: 43 } }, next);

    assert.equal(calls, 2);
  });

  it("rate limits excessive requests per user", async () => {
    const limit = createRateLimitMiddleware({ windowMs: 1000, maxRequests: 2 });
    let calls = 0;
    const next = async () => { calls += 1; };
    const ctx = { from: { id: 7 }, async answerCbQuery() {} };

    await limit(ctx, next);
    await limit(ctx, next);
    await limit(ctx, next);

    assert.equal(calls, 2);
  });
});

describe("ui helpers", () => {
  it("formats progress bars cleanly", () => {
    assert.equal(formatProgressBar(0, 10), "░░░░░░░░░░ 0%");
    assert.equal(formatProgressBar(50, 10), "█████░░░░░ 50%");
    assert.equal(formatProgressBar(100, 10), "██████████ 100%");
  });
});
