import mongoose from "mongoose";

const lessonSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 160,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1200,
    default: "",
  },
  durationMinutes: {
    type: Number,
    min: 1,
    max: 1440,
  },
  videoUrl: {
    type: String,
    trim: true,
    maxlength: 500,
    default: "",
  },
  content: {
    type: String,
    trim: true,
    maxlength: 10000,
    default: "",
  },
  learningObjectives: {
    type: [String],
    default: [],
  },
  practiceInstructions: {
    type: String,
    trim: true,
    maxlength: 5000,
    default: "",
  },
  takeaways: {
    type: [String],
    default: [],
  },
  translations: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  resources: {
    type: [{
      name: { type: String, trim: true, maxlength: 160, required: true },
      description: { type: String, trim: true, maxlength: 600, default: "" },
      type: { type: String, trim: true, maxlength: 60, default: "link" },
      url: { type: String, trim: true, maxlength: 2000, required: true },
    }],
    default: [],
  },
  status: {
    type: String,
    enum: ["draft", "published"],
    default: "draft",
  },
  isFreePreview: {
    type: Boolean,
    default: false,
  },
  order: {
    type: Number,
    min: 0,
    default: 0,
  },
});

const moduleSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1200,
    default: "",
  },
  lessons: {
    type: [lessonSchema],
    default: [],
    validate: {
      validator: (lessons) => lessons.length <= 30,
      message: "A module cannot contain more than 30 lessons.",
    },
  },
});

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    category: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "Umumiy",
    },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "beginner",
    },
    translations: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    coverImage: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    learningObjectives: {
      type: [{
        type: String,
        trim: true,
        maxlength: 240,
      }],
      default: [],
      validate: {
        validator: (objectives) => objectives.length <= 12,
        message: "A course cannot contain more than 12 learning objectives.",
      },
    },
    prerequisites: {
      type: [{
        type: String,
        trim: true,
        maxlength: 240,
      }],
      default: [],
      validate: {
        validator: (items) => items.length <= 12,
        message: "A course cannot contain more than 12 prerequisites.",
      },
    },
    curriculum: {
      type: [moduleSchema],
      default: [],
      validate: {
        validator: (modules) => modules.length <= 20,
        message: "A course cannot contain more than 20 modules.",
      },
    },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "published",
      index: true,
    },
    visibility: {
      type: String,
      enum: ["public", "private", "unlisted"],
      default: "public",
    },
    sequentialLessons: {
      type: Boolean,
      default: false,
    },
    prerequisiteCourses: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Course",
      }],
      default: [],
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

courseSchema.index({ status: 1, category: 1, difficulty: 1 });
courseSchema.index({ teacher: 1, updatedAt: -1 });

const Course = mongoose.model("Course", courseSchema);

export default Course;
