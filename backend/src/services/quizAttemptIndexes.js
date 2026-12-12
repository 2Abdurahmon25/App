import { QuizAttempt } from "../models/Learning.js";

const activeAttemptIndexName = "one_active_quiz_attempt_per_student";

function isActiveAttemptIndex(index) {
  return index.name === activeAttemptIndexName
    && index.unique === true
    && hasActiveAttemptKey(index)
    && index.partialFilterExpression?.status === "active";
}

function hasActiveAttemptKey(index) {
  const keys = Object.keys(index.key || {});
  return keys.length === 2
    && keys[0] === "student"
    && index.key.student === 1
    && keys[1] === "quiz"
    && index.key.quiz === 1;
}

export async function ensureQuizAttemptIndexes(model = QuizAttempt) {
  const collection = model.collection;
  try {
    await model.createCollection();
  } catch (error) {
    if (error?.code !== 48) throw error;
  }

  const duplicateGroups = await collection.aggregate([
    { $match: { status: { $in: ["active", "submitting"] } } },
    { $sort: { student: 1, quiz: 1, startedAt: 1, _id: 1 } },
    {
      $group: {
        _id: { student: "$student", quiz: "$quiz" },
        attempts: { $push: "$_id" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]).toArray();

  const now = new Date();
  for (const group of duplicateGroups) {
    const duplicates = group.attempts.slice(1);
    await collection.updateMany(
      { _id: { $in: duplicates }, status: { $in: ["active", "submitting"] } },
      {
        $set: {
          status: "expired",
          submittedAt: now,
          submissionStartedAt: null,
          submissionLeaseId: null,
        },
      },
    );
  }

  await collection.updateMany(
    { status: "submitting" },
    { $set: { status: "active", submissionStartedAt: null, submissionLeaseId: null } },
  );

  const existingIndexes = await collection.indexes();
  for (const index of existingIndexes) {
    if (!hasActiveAttemptKey(index) || isActiveAttemptIndex(index)) continue;
    await collection.dropIndex(index.name);
  }

  await model.createIndexes();
  const deployedIndexes = await collection.indexes();
  if (!deployedIndexes.some(isActiveAttemptIndex)) {
    throw new Error("The unique active quiz-attempt index was not created.");
  }
}
