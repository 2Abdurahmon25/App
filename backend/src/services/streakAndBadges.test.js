import assert from "node:assert/strict";
import { test } from "node:test";
import {
  computeStreakUpdate,
  evaluateBadges,
  unlockEarnedBadges,
  updateStreakForActivity,
  utcDayDiff,
} from "./streakAndBadges.js";

const at = (iso) => new Date(iso);

test("UTC day diff ignores time-of-day", () => {
  assert.equal(utcDayDiff(at("2026-01-02T23:59:00Z"), at("2026-01-01T00:01:00Z")), 1);
  assert.equal(utcDayDiff(at("2026-01-01T23:00:00Z"), at("2026-01-01T01:00:00Z")), 0);
  assert.equal(utcDayDiff(at("2026-01-04"), at("2026-01-01")), 3);
});

test("streak: first activity starts at 1, same day unchanged, next day increments", () => {
  const first = computeStreakUpdate({ streakCurrent: 0, now: at("2026-01-01T10:00:00Z") });
  assert.equal(first.streakCurrent, 1);
  assert.equal(first.streakFreezeConsumed, false);

  const sameDay = computeStreakUpdate({
    lastActivityDate: at("2026-01-01T08:00:00Z"),
    streakCurrent: 1,
    streakBest: 1,
    now: at("2026-01-01T20:00:00Z"),
  });
  assert.equal(sameDay.streakCurrent, 1);

  const nextDay = computeStreakUpdate({
    lastActivityDate: at("2026-01-01T08:00:00Z"),
    streakCurrent: 1,
    streakBest: 1,
    now: at("2026-01-02T09:00:00Z"),
  });
  assert.equal(nextDay.streakCurrent, 2);
  assert.equal(nextDay.streakBest, 2);
});

test("streak: exactly one missed day consumes a freeze; two or more resets", () => {
  const withFreeze = computeStreakUpdate({
    lastActivityDate: at("2026-01-01T08:00:00Z"),
    streakCurrent: 4,
    streakBest: 6,
    streakFreezes: 1,
    now: at("2026-01-03T09:00:00Z"),
  });
  assert.equal(withFreeze.streakFreezeConsumed, true);
  assert.equal(withFreeze.streakCurrent, 5);
  assert.equal(withFreeze.streakBest, 6);
  assert.equal(withFreeze.freezesRemaining, 0);

  const noFreeze = computeStreakUpdate({
    lastActivityDate: at("2026-01-01T08:00:00Z"),
    streakCurrent: 4,
    streakBest: 6,
    streakFreezes: 0,
    now: at("2026-01-03T09:00:00Z"),
  });
  assert.equal(noFreeze.streakFreezeConsumed, false);
  assert.equal(noFreeze.streakCurrent, 1);
  assert.equal(noFreeze.streakBest, 6);

  const twoMissed = computeStreakUpdate({
    lastActivityDate: at("2026-01-01T08:00:00Z"),
    streakCurrent: 4,
    streakBest: 6,
    streakFreezes: 2,
    now: at("2026-01-04T09:00:00Z"),
  });
  assert.equal(twoMissed.streakFreezeConsumed, false);
  assert.equal(twoMissed.streakCurrent, 1);
  assert.equal(twoMissed.freezesRemaining, 2);
});

test("updateStreakForActivity consumes the freeze atomically and logs it", async () => {
  const user = {
    _id: "student-1",
    sparksBalance: 10,
    streakCurrent: 3,
    streakBest: 3,
    streakFreezes: undefined,
    lastActivityDate: at("2026-01-01T08:00:00Z"),
    perks: { hintTokens: 1, streakFreezes: 1, unlockedPracticePacks: [] },
  };
  const transactions = [];
  const UserModel = {
    findById: async () => user,
    findOneAndUpdate: async (filter, update) => {
      if (update.$set) Object.assign(user, update.$set);
      if (update.$inc?.["perks.streakFreezes"]) user.perks.streakFreezes += update.$inc["perks.streakFreezes"];
      return user;
    },
  };
  const TransactionModel = { create: async (data) => { transactions.push(data); return data; } };

  const result = await updateStreakForActivity({
    UserModel,
    TransactionModel,
    userId: user._id,
    now: at("2026-01-03T09:00:00Z"),
  });
  assert.equal(result.streakFreezeConsumed, true);
  assert.equal(result.streakCurrent, 4);
  assert.equal(user.perks.streakFreezes, 0);
  assert.equal(transactions.length, 1);
  assert.equal(transactions[0].type, "streak_freeze_used");
});

test("badge evaluator applies milestone rules", () => {
  assert.deepEqual(evaluateBadges({}), []);
  assert.deepEqual(
    evaluateBadges({ completedLessons: 1, passedQuizzes: 1 }),
    ["first_lesson", "first_quiz_passed"],
  );
  assert.ok(evaluateBadges({ hasPerfectScore: true }).includes("perfect_score"));
  assert.ok(evaluateBadges({ bestScore: 100 }).includes("perfect_score"));
  assert.ok(evaluateBadges({ streakCurrent: 7 }).includes("streak_7"));
  assert.ok(evaluateBadges({ completedCourses: 1 }).includes("course_graduate"));
  assert.ok(evaluateBadges({ chessSolved: true }).includes("chess_solver"));
  assert.ok(evaluateBadges({ languagesLearned: 2 }).includes("polyglot"));
  assert.ok(evaluateBadges({ distinctCategoriesCompleted: 2 }).includes("polyglot"));
  assert.ok(evaluateBadges({ sparksEarnedTotal: 50 }).includes("spark_collector_50"));
  assert.ok(!evaluateBadges({ sparksEarnedTotal: 49 }).includes("spark_collector_50"));
});

test("unlockEarnedBadges only adds badges the user does not already have", async () => {
  const user = {
    _id: "student-1",
    unlockedBadges: [{ key: "first_lesson", unlockedAt: at("2026-01-01") }],
  };
  const UserModel = {
    findById: async () => user,
    findOneAndUpdate: async (filter, update) => {
      user.unlockedBadges.push(...update.$push.unlockedBadges.$each);
      return user;
    },
  };
  const fresh = await unlockEarnedBadges({
    UserModel,
    userId: user._id,
    stats: { completedLessons: 2, passedQuizzes: 1 },
  });
  assert.deepEqual(fresh, ["first_quiz_passed"]);
  assert.equal(user.unlockedBadges.length, 2);

  const again = await unlockEarnedBadges({
    UserModel,
    userId: user._id,
    stats: { completedLessons: 2, passedQuizzes: 1 },
  });
  assert.deepEqual(again, []);
});
