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
      enum: ["draft", "published"],
      default: "published",
      index: true,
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

const Course = mongoose.model("Course", courseSchema);

export default Course;
