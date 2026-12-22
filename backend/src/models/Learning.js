import mongoose from "mongoose";

const quizQuestionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  type: { type: String, enum: ["single", "multiple", "boolean"], required: true },
  options: {
    type: [{
      text: { type: String, required: true, trim: true, maxlength: 500 },
      isCorrect: { type: Boolean, default: false },
    }],
    default: [],
  },
  correctAnswerIndex: { type: Number, min: 0 },
  correctBooleanAnswer: { type: Boolean },
  explanation: { type: String, trim: true, maxlength: 2000, default: "" },
  points: { type: Number, min: 0, max: 1000, default: 1 },
  order: { type: Number, min: 0, default: 0 },
}, { _id: true });

const quizSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  lesson: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 3000, default: "" },
  passingScore: { type: Number, min: 0, max: 100, default: 70 },
  timeLimitMinutes: { type: Number, min: 1, max: 1440, default: null },
  maxAttempts: { type: Number, min: 1, max: 100, default: 3 },
  allowRetry: { type: Boolean, default: true },
  status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
  questions: { type: [quizQuestionSchema], default: [] },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
}, { timestamps: true });

const attemptSchema = new mongoose.Schema({
  quiz: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  answers: { type: [mongoose.Schema.Types.Mixed], default: [] },
  results: { type: [mongoose.Schema.Types.Mixed], default: [] },
  score: { type: Number, min: 0, max: 100, default: 0 },
  earnedPoints: { type: Number, min: 0, default: 0 },
  totalPoints: { type: Number, min: 0, default: 0 },
  passed: { type: Boolean, default: false },
  livesRemaining: { type: Number, min: 0, max: 3, default: 3 },
  mistakesCount: { type: Number, min: 0, default: 0 },
  sparksAwarded: { type: Number, min: 0, default: 0 },
  rewardClaimed: { type: Boolean, default: false },
  hintsUsedQuestionIds: { type: [String], default: [] },
  startedAt: { type: Date, default: Date.now },
  submissionStartedAt: { type: Date, default: null },
  submissionLeaseId: { type: String, default: null },
  submittedAt: { type: Date, default: null },
  status: { type: String, enum: ["active", "submitted", "expired"], default: "submitted" },
}, { timestamps: true, autoIndex: false });
attemptSchema.index(
  { student: 1, quiz: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "active" },
    name: "one_active_quiz_attempt_per_student",
  },
);

const announcementSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 5000 },
  pinned: { type: Boolean, default: false },
}, { timestamps: true });

const discussionSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  lesson: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  body: { type: String, required: true, trim: true, maxlength: 3000 },
  parent: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  removed: { type: Boolean, default: false },
}, { timestamps: true });

const noteSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  lesson: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  body: { type: String, required: true, trim: true, maxlength: 10000 },
}, { timestamps: true });

const bookmarkSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  lesson: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
}, { timestamps: true });
bookmarkSchema.index({ student: 1, course: 1, lesson: 1 }, { unique: true });

const courseReviewSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  comment: { type: String, trim: true, maxlength: 1000, default: "" },
}, { timestamps: true });
courseReviewSchema.index({ course: 1, student: 1 }, { unique: true });
discussionSchema.index({ course: 1, lesson: 1, createdAt: 1 });
announcementSchema.index({ course: 1, pinned: -1, createdAt: -1 });

export const Quiz = mongoose.model("Quiz", quizSchema);
export const QuizAttempt = mongoose.model("QuizAttempt", attemptSchema);
export const Announcement = mongoose.model("Announcement", announcementSchema);
export const Discussion = mongoose.model("Discussion", discussionSchema);
export const LessonNote = mongoose.model("LessonNote", noteSchema);
export const LessonBookmark = mongoose.model("LessonBookmark", bookmarkSchema);
export const CourseReview = mongoose.model("CourseReview", courseReviewSchema);
