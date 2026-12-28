import mongoose from "mongoose";

const teacherApplicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    bio: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 1200,
    },
    expertise: {
      type: [String],
      default: [],
      validate: {
        validator(items) {
          return Array.isArray(items) && items.length <= 10;
        },
        message: "You can list up to 10 expertise topics.",
      },
    },
    portfolioUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: 600,
      default: "",
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

teacherApplicationSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);

const TeacherApplication = mongoose.model("TeacherApplication", teacherApplicationSchema);

export default TeacherApplication;
