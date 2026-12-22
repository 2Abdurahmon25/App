import mongoose from "mongoose";

const sparkTransactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["quiz_reward", "lesson_bonus", "store_purchase", "hint_used", "streak_freeze_used"],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    balanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    sourceType: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },
    sourceId: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false },
);

sparkTransactionSchema.index({ user: 1, createdAt: -1 });
// A quiz can legitimately credit more than once over time (only the positive
// delta when a student improves), so quiz rewards are indexed, not unique.
// Store purchases must never be duplicated for the same user/item.
sparkTransactionSchema.index(
  { user: 1, type: 1, sourceType: 1, sourceId: 1 },
  {
    unique: true,
    partialFilterExpression: { type: "store_purchase" },
    name: "one_store_purchase_per_user_item",
  },
);
sparkTransactionSchema.index({ user: 1, sourceType: 1, sourceId: 1, createdAt: -1 });

const SparkTransaction = mongoose.model("SparkTransaction", sparkTransactionSchema);

export default SparkTransaction;
