// UTC-safe streak tracking and milestone badge evaluation.
// Pure date/badge logic is exported for unit testing; persistence helpers
// accept injected models to follow the repo's mocked-model test pattern.

export const BADGE_KEYS = Object.freeze([
  "first_lesson",
  "first_quiz_passed",
  "perfect_score",
  "streak_7",
  "course_graduate",
  "chess_solver",
  "polyglot",
  "spark_collector_50",
]);

function startOfUtcDay(value) {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function utcDayDiff(later, earlier) {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((startOfUtcDay(later).getTime() - startOfUtcDay(earlier).getTime()) / msPerDay);
}

/**
 * Compute the next streak state for an activity happening at `now`.
 * - No previous activity: streak becomes 1.
 * - Same UTC day: unchanged.
 * - Next UTC day: +1.
 * - Exactly one missed day with a freeze available: consume 1 freeze and
 *   keep the streak going (+1 for today, bridged by the freeze).
 * - Two or more missed days (or no freeze): reset to 1.
 */
export function computeStreakUpdate({
  lastActivityDate,
  streakCurrent = 0,
  streakBest = 0,
  streakFreezes = 0,
  now = new Date(),
} = {}) {
  const current = Number.isFinite(streakCurrent) ? Math.max(0, streakCurrent) : 0;
  const best = Number.isFinite(streakBest) ? Math.max(0, streakBest) : 0;
  const freezes = Number.isFinite(streakFreezes) ? Math.max(0, streakFreezes) : 0;

  if (!lastActivityDate) {
    const next = Math.max(1, current);
    return { streakCurrent: next, streakBest: Math.max(best, next), streakFreezeConsumed: false, freezesRemaining: freezes };
  }

  const diff = utcDayDiff(now, lastActivityDate);
  if (diff <= 0) {
    return { streakCurrent: current, streakBest: Math.max(best, current), streakFreezeConsumed: false, freezesRemaining: freezes };
  }
  if (diff === 1) {
    const next = current + 1;
    return { streakCurrent: next, streakBest: Math.max(best, next), streakFreezeConsumed: false, freezesRemaining: freezes };
  }
  if (diff === 2 && freezes >= 1) {
    const next = current + 1;
    return { streakCurrent: next, streakBest: Math.max(best, next), streakFreezeConsumed: true, freezesRemaining: freezes - 1 };
  }
  return { streakCurrent: 1, streakBest: Math.max(best, 1), streakFreezeConsumed: false, freezesRemaining: freezes };
}

/**
 * Evaluate milestone badges from aggregate stats. Pure and total: unknown
 * stats default to 0/false so partial callers (quiz-only, lesson-only)
 * still get correct results for the badges they can evidence.
 */
export function evaluateBadges(stats = {}) {
  const earned = [];
  if ((stats.completedLessons || 0) >= 1) earned.push("first_lesson");
  if ((stats.passedQuizzes || 0) >= 1) earned.push("first_quiz_passed");
  if (stats.hasPerfectScore === true || (stats.bestScore || 0) >= 100) earned.push("perfect_score");
  if ((stats.streakCurrent || 0) >= 7) earned.push("streak_7");
  if ((stats.completedCourses || 0) >= 1) earned.push("course_graduate");
  if (stats.chessSolved === true || (stats.chessLessonsSolved || 0) >= 1) earned.push("chess_solver");
  if ((stats.languagesLearned || 0) >= 2 || (stats.distinctCategoriesCompleted || 0) >= 2) earned.push("polyglot");
  if ((stats.sparksEarnedTotal || 0) >= 50) earned.push("spark_collector_50");
  return earned.filter((key) => BADGE_KEYS.includes(key));
}

export function pendingBadges(user, earnedKeys) {
  const owned = new Set(
    (Array.isArray(user?.unlockedBadges) ? user.unlockedBadges : [])
      .map((badge) => (typeof badge === "string" ? badge : badge?.key))
      .filter(Boolean),
  );
  return earnedKeys.filter((key) => BADGE_KEYS.includes(key) && !owned.has(key));
}

/**
 * Record today's learning activity: update streak (consuming a freeze when
 * bridging exactly one missed day) and stamp lastActivityDate. Writes a
 * `streak_freeze_used` ledger entry when a freeze is consumed.
 */
export async function updateStreakForActivity({
  UserModel,
  TransactionModel,
  userId,
  now = new Date(),
}) {
  const user = await UserModel.findById(userId);
  if (!user) {
    return { streakCurrent: 0, streakBest: 0, streakFreezeConsumed: false };
  }
  const freezes = Number(user.perks?.streakFreezes) || 0;
  const result = computeStreakUpdate({
    lastActivityDate: user.lastActivityDate || null,
    streakCurrent: Number(user.streakCurrent) || 0,
    streakBest: Number(user.streakBest) || 0,
    streakFreezes: freezes,
    now,
  });

  const update = {
    $set: {
      streakCurrent: result.streakCurrent,
      streakBest: result.streakBest,
      lastActivityDate: now,
    },
  };
  if (result.streakFreezeConsumed) {
    update.$inc = { "perks.streakFreezes": -1 };
  }
  const updated = await UserModel.findOneAndUpdate({ _id: userId }, update, { new: true });
  const finalUser = updated || user;

  if (result.streakFreezeConsumed && TransactionModel) {
    await TransactionModel.create({
      user: userId,
      type: "streak_freeze_used",
      amount: 0,
      balanceAfter: Number(finalUser.sparksBalance) || 0,
      sourceType: "streak",
      sourceId: startOfUtcDay(now).toISOString().slice(0, 10),
      metadata: { streakCurrent: result.streakCurrent },
    });
  }

  return {
    streakCurrent: result.streakCurrent,
    streakBest: result.streakBest,
    streakFreezeConsumed: result.streakFreezeConsumed,
    freezesRemaining: Number(finalUser.perks?.streakFreezes ?? result.freezesRemaining) || 0,
  };
}

/** Unlock any newly earned badges; returns the newly unlocked keys. */
export async function unlockEarnedBadges({ UserModel, userId, stats, now = new Date() }) {
  const user = await UserModel.findById(userId);
  if (!user) return [];
  const earned = evaluateBadges(stats);
  const fresh = pendingBadges(user, earned);
  if (!fresh.length) return [];

  const stamped = fresh.map((key) => ({ key, unlockedAt: now }));
  const updated = await UserModel.findOneAndUpdate(
    { _id: userId },
    { $push: { unlockedBadges: { $each: stamped } } },
    { new: true },
  );
  return updated ? fresh : [];
}
