// Server-authoritative Sparks rewards for quiz submissions.
// Pure calculations are exported for unit testing; the award step uses an
// atomic increment on the wallet (both spendable balance and lifetime
// earned total) followed by a ledger entry.

export const MAX_LIVES = 3;
export const MAX_QUIZ_REWARD = 5;

export function calculateLivesRemaining(mistakesCount) {
  const mistakes = Number.isFinite(mistakesCount) ? Math.max(0, Math.floor(mistakesCount)) : 0;
  return Math.max(0, MAX_LIVES - mistakes);
}

export function calculateQuizReward(passed, mistakesCount) {
  if (passed !== true) return 0;
  const mistakes = Number.isFinite(mistakesCount) ? Math.max(0, Math.floor(mistakesCount)) : 0;
  return Math.max(1, MAX_QUIZ_REWARD - mistakes);
}

/** Only the improvement over the student's previous best on this quiz pays out. */
export function calculateRewardDelta(grossReward, previousBestAwarded) {
  const gross = Number.isFinite(grossReward) ? Math.max(0, Math.floor(grossReward)) : 0;
  const previousBest = Number.isFinite(previousBestAwarded)
    ? Math.max(0, Math.floor(previousBestAwarded))
    : 0;
  return Math.max(0, gross - previousBest);
}

export function previousBestAwarded(attempts) {
  if (!Array.isArray(attempts)) return 0;
  return attempts.reduce(
    (best, attempt) => Math.max(
      best,
      Number(attempt?.sparksAwarded) || Number(attempt?.diamondsAwarded) || 0,
    ),
    0,
  );
}

/**
 * Credit the positive delta (if any) to the wallet and ledger.
 * Models are injected so unit tests can use the repo's mocked-model pattern.
 * Returns { rewardDelta, sparksBalance, sparksEarnedTotal }.
 */
export async function awardQuizReward({
  UserModel,
  TransactionModel,
  userId,
  quizId,
  courseId,
  grossReward,
  previousBest,
  attemptId,
}) {
  const rewardDelta = calculateRewardDelta(grossReward, previousBest);

  if (rewardDelta <= 0) {
    const user = await UserModel.findById(userId);
    return {
      rewardDelta: 0,
      sparksBalance: Number(user?.sparksBalance) || 0,
      sparksEarnedTotal: Number(user?.sparksEarnedTotal) || 0,
    };
  }

  const updated = await UserModel.findOneAndUpdate(
    { _id: userId },
    {
      $inc: {
        sparksBalance: rewardDelta,
        sparksEarnedTotal: rewardDelta,
      },
    },
    { new: true },
  );
  if (!updated) {
    throw new Error("Could not credit Sparks: user not found.");
  }

  const balanceAfter = Number(updated.sparksBalance) || 0;
  await TransactionModel.create({
    user: userId,
    type: "quiz_reward",
    amount: rewardDelta,
    balanceAfter,
    sourceType: "quiz",
    sourceId: String(quizId),
    metadata: {
      courseId: courseId ? String(courseId) : "",
      attemptId: attemptId ? String(attemptId) : "",
      grossReward,
      previousBest: previousBestAwardedValue(previousBest),
    },
  });

  return {
    rewardDelta,
    sparksBalance: balanceAfter,
    sparksEarnedTotal: Number(updated.sparksEarnedTotal) || 0,
  };
}

function previousBestAwardedValue(value) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
