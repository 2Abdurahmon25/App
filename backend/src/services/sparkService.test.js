import assert from "node:assert/strict";
import { test } from "node:test";
import {
  awardQuizReward,
  calculateLivesRemaining,
  calculateQuizReward,
  calculateRewardDelta,
  previousBestAwarded,
} from "./sparkService.js";

test("lives remaining is 3 minus server-counted mistakes, floored at 0", () => {
  assert.equal(calculateLivesRemaining(0), 3);
  assert.equal(calculateLivesRemaining(1), 2);
  assert.equal(calculateLivesRemaining(3), 0);
  assert.equal(calculateLivesRemaining(9), 0);
});

test("quiz reward is up to 5 Sparks on pass and 0 on fail", () => {
  assert.equal(calculateQuizReward(true, 0), 5);
  assert.equal(calculateQuizReward(true, 2), 3);
  assert.equal(calculateQuizReward(true, 10), 1);
  assert.equal(calculateQuizReward(false, 0), 0);
  assert.equal(calculateQuizReward(false, 2), 0);
});

test("reward delta only pays the improvement over the previous best (anti-farming)", () => {
  assert.equal(calculateRewardDelta(5, 0), 5);
  assert.equal(calculateRewardDelta(5, 5), 0);
  assert.equal(calculateRewardDelta(3, 5), 0);
  assert.equal(calculateRewardDelta(5, 3), 2);
  assert.equal(previousBestAwarded([{ sparksAwarded: 2 }, { sparksAwarded: 4 }]), 4);
  assert.equal(previousBestAwarded([]), 0);
  assert.equal(previousBestAwarded(null), 0);
});

test("awardQuizReward credits each improvement once and never duplicates", async () => {
  const user = { _id: "student-1", sparksBalance: 0, sparksEarnedTotal: 0 };
  const transactions = [];
  const UserModel = {
    findById: async () => user,
    findOneAndUpdate: async (filter, update) => {
      assert.equal(String(filter._id), user._id);
      user.sparksBalance += update.$inc.sparksBalance;
      user.sparksEarnedTotal += update.$inc.sparksEarnedTotal;
      return user;
    },
  };
  const TransactionModel = {
    create: async (data) => {
      transactions.push(data);
      return data;
    },
  };
  const base = {
    UserModel,
    TransactionModel,
    userId: user._id,
    quizId: "quiz-1",
    courseId: "course-1",
    attemptId: "attempt-1",
  };

  const first = await awardQuizReward({ ...base, grossReward: 3, previousBest: 0 });
  assert.equal(first.rewardDelta, 3);
  assert.equal(first.sparksBalance, 3);
  assert.equal(transactions.length, 1);

  const retake = await awardQuizReward({ ...base, grossReward: 3, previousBest: 3 });
  assert.equal(retake.rewardDelta, 0);
  assert.equal(retake.sparksBalance, 3);
  assert.equal(transactions.length, 1);

  const improved = await awardQuizReward({ ...base, grossReward: 5, previousBest: 3 });
  assert.equal(improved.rewardDelta, 2);
  assert.equal(improved.sparksBalance, 5);
  assert.equal(user.sparksEarnedTotal, 5);
  assert.equal(transactions.length, 2);
  assert.equal(transactions[1].type, "quiz_reward");
  assert.equal(transactions[1].amount, 2);
});
