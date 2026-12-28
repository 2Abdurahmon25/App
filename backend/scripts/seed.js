import "../src/config/env.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import connectDB from "../src/config/db.js";
import Course from "../src/models/Course.js";
import { Quiz } from "../src/models/Learning.js";
import User from "../src/models/User.js";
import { getSeedItems } from "./seedData/index.js";

const demoPassword = process.env.SEED_DEMO_PASSWORD?.trim();
const usersToSeed = [
  { name: "Academia Admin", email: "admin@academia.local", role: "admin" },
  { name: "Amina Karimova", email: "teacher@academia.local", role: "teacher" },
  { name: "Jasur Aliyev", email: "student1@academia.local", role: "student" },
  { name: "Madina Rasulova", email: "student2@academia.local", role: "student" },
];

function parseCategoryArg(argv) {
  const flag = argv.find((arg) => arg.startsWith("--category="));
  return flag ? flag.slice("--category=".length).trim() : "";
}

async function seed() {
  if (!demoPassword) {
    throw new Error("SEED_DEMO_PASSWORD environment variable is required.");
  }

  const categorySlug = parseCategoryArg(process.argv.slice(2));
  const items = getSeedItems(categorySlug);

  await connectDB();

  const passwordHash = await bcrypt.hash(demoPassword, 10);
  const seededUsers = new Map();

  for (const userSpec of usersToSeed) {
    const user = await User.findOneAndUpdate(
      { email: userSpec.email },
      {
        $setOnInsert: {
          name: userSpec.name,
          email: userSpec.email,
          password: passwordHash,
          role: userSpec.role,
          emailVerified: true,
        },
      },
      { upsert: true, new: true },
    );
    seededUsers.set(userSpec.role, user);
  }

  const teacherId = seededUsers.get("teacher")._id;

  const courseOps = items.map(({ course }) => ({
    updateOne: {
      filter: { _id: course._id },
      update: {
        $set: {
          title: course.title,
          description: course.description,
          category: course.category,
          difficulty: course.difficulty,
          learningObjectives: course.learningObjectives,
          translations: course.translations,
          status: course.status,
          curriculum: course.curriculum,
          instructor: teacherId,
        },
      },
      upsert: true,
    },
  }));

  const quizOps = items.map(({ quiz }) => ({
    updateOne: {
      filter: { _id: quiz._id },
      update: {
        $set: {
          course: quiz.course,
          title: quiz.title,
          passingScore: quiz.passingScore,
          maxAttempts: quiz.maxAttempts,
          allowRetry: quiz.allowRetry,
          timeLimitMinutes: quiz.timeLimitMinutes,
          questions: quiz.questions,
        },
      },
      upsert: true,
    },
  }));

  if (courseOps.length) await Course.bulkWrite(courseOps, { ordered: false });
  if (quizOps.length) await Quiz.bulkWrite(quizOps, { ordered: false });

  const summary = new Map();
  let totalModules = 0;
  let totalLessons = 0;

  for (const { course } of items) {
    const modulesCount = course.curriculum.length;
    const lessonsCount = course.curriculum.reduce((sum, m) => sum + m.lessons.length, 0);
    totalModules += modulesCount;
    totalLessons += lessonsCount;

    const current = summary.get(course.category) || {
      category: course.category,
      courses: 0,
      modules: 0,
      lessons: 0,
      quizzes: 0,
    };
    current.courses += 1;
    current.modules += modulesCount;
    current.lessons += lessonsCount;
    current.quizzes += 1;
    summary.set(course.category, current);
  }

  console.table([...summary.values()]);
  console.log(
    `Seeded ${items.length} courses, ${totalModules} modules, ${totalLessons} lessons, ${items.length} quizzes.`,
  );
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error("Seed failed:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
