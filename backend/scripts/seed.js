import "../src/config/env.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import connectDB from "../src/config/db.js";
import Course from "../src/models/Course.js";
import Enrollment from "../src/models/Enrollment.js";
import {
  Announcement,
  Discussion,
  LessonBookmark,
  LessonNote,
  Quiz,
  QuizAttempt,
} from "../src/models/Learning.js";
import User from "../src/models/User.js";

const demoPassword = "EduFlowDemo2026!";
const usersToSeed = [
  { key: "admin", name: "EduFlow Admin", email: "admin@eduflow.local", role: "admin" },
  { key: "teacher", name: "Amina Karimova", email: "teacher@eduflow.local", role: "teacher" },
  { key: "studentOne", name: "Jasur Aliyev", email: "student1@eduflow.local", role: "student" },
  { key: "studentTwo", name: "Madina Rasulova", email: "student2@eduflow.local", role: "student" },
];

const lessonContent = (title, videoUrl) => ({
  title,
  description: `Learn the core ideas behind ${title.toLowerCase()}.`,
  durationMinutes: 18,
  videoUrl,
  content: `${title}\n\nThis lesson introduces practical concepts and a guided example.`,
  learningObjectives: [`Explain the key ideas in ${title.toLowerCase()}.`],
  practiceInstructions: `Create a small practice exercise using the ideas from ${title.toLowerCase()}.`,
  takeaways: ["Break the task into small steps.", "Test your work before moving on."],
  resources: [{
    name: "MDN Web Docs",
    description: "A reference for further study.",
    type: "documentation",
    url: "https://developer.mozilla.org/",
  }],
  status: "published",
});

const courseBlueprints = [
  {
    _id: "64c200000000000000000001",
    title: "Web Development Foundations",
    description: "Build a foundation in HTML, CSS, and accessible web layouts.",
    category: "Web Development",
    difficulty: "beginner",
    learningObjectives: ["Create accessible page structure", "Style responsive layouts"],
    curriculum: [
      {
        _id: "64c210000000000000000001",
        title: "Structure and Style",
        description: "Start with page structure and visual presentation.",
        lessons: [
          { _id: "64c211000000000000000001", ...lessonContent("Semantic HTML", "https://www.youtube.com/watch?v=UB1O30fR-EE") },
          { _id: "64c211000000000000000002", ...lessonContent("Responsive CSS", "https://vimeo.com/76979871") },
        ],
      },
      {
        _id: "64c210000000000000000002",
        title: "Practical Web Patterns",
        description: "Apply reusable patterns to a small project.",
        lessons: [
          { _id: "64c211000000000000000003", ...lessonContent("Accessible Navigation", "https://developer.mozilla.org/en-US/docs/Web/Accessibility") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000002",
    title: "Data Literacy with Python",
    description: "Learn to explore, summarize, and communicate small datasets.",
    category: "Data and Digital Skills",
    difficulty: "intermediate",
    learningObjectives: ["Inspect tabular data", "Summarize findings clearly"],
    curriculum: [
      {
        _id: "64c220000000000000000001",
        title: "Working with Data",
        lessons: [
          { _id: "64c221000000000000000001", ...lessonContent("Reading a Dataset", "https://www.youtube.com/watch?v=rfscVS0vtbw") },
          { _id: "64c221000000000000000002", ...lessonContent("Descriptive Statistics", "https://example.com/statistics.mp4") },
        ],
      },
      {
        _id: "64c220000000000000000002",
        title: "Sharing Insights",
        lessons: [
          { _id: "64c221000000000000000003", ...lessonContent("Clear Data Stories", "https://example.com/data-story.webm") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000003",
    title: "Design Thinking Essentials",
    description: "Practice user-centered problem framing and prototyping.",
    category: "Design",
    difficulty: "beginner",
    learningObjectives: ["Frame a user need", "Prototype and reflect"],
    curriculum: [
      {
        _id: "64c230000000000000000001",
        title: "Understand the Problem",
        lessons: [
          { _id: "64c231000000000000000001", ...lessonContent("User Interviews", "https://www.youtube.com/watch?v=Q2bZ8_4dGFM") },
          { _id: "64c231000000000000000002", ...lessonContent("Problem Statements", "https://example.com/design-thinking") },
        ],
      },
      {
        _id: "64c230000000000000000002",
        title: "Prototype and Learn",
        lessons: [
          { _id: "64c231000000000000000003", ...lessonContent("Rapid Prototyping", "https://example.com/prototype.mp4") },
        ],
      },
    ],
  },
];

const courseIds = courseBlueprints.map((course) => course._id);
const quizId = "64c300000000000000000001";
const seededAnnouncementIds = [
  "64c310000000000000000001",
  "64c310000000000000000002",
];
const seededDiscussionIds = [
  "64c320000000000000000001",
  "64c320000000000000000002",
];

async function resetSeedData() {
  const emails = usersToSeed.map((user) => user.email);
  const existingUsers = await User.find({ email: { $in: emails } }).select("_id");
  const studentIds = existingUsers.map((user) => user._id);
  const affectedEnrollments = [
    ...(studentIds.length ? [{ student: { $in: studentIds } }] : []),
    { course: { $in: courseIds } },
  ];

  await Promise.all([
    Enrollment.deleteMany({ $or: affectedEnrollments }),
    QuizAttempt.deleteMany({ quiz: quizId }),
    Quiz.deleteMany({ _id: quizId }),
    Announcement.deleteMany({ _id: { $in: seededAnnouncementIds } }),
    Discussion.deleteMany({ _id: { $in: seededDiscussionIds } }),
    LessonNote.deleteMany({ course: { $in: courseIds } }),
    LessonBookmark.deleteMany({ course: { $in: courseIds } }),
    Course.deleteMany({ _id: { $in: courseIds } }),
    User.deleteMany({ email: { $in: emails } }),
  ]);
}

async function seedData() {
  const password = await bcrypt.hash(demoPassword, 12);
  const seededUsers = {};
  for (const user of usersToSeed) {
    seededUsers[user.key] = await User.findOneAndUpdate(
      { email: user.email },
      {
        $set: {
          name: user.name,
          email: user.email,
          role: user.role,
          password,
          emailVerified: true,
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  const seededCourses = [];
  for (const blueprint of courseBlueprints) {
    const { _id, ...courseData } = blueprint;
    const course = await Course.findOneAndUpdate(
      { _id },
      {
        $set: {
          ...courseData,
          teacher: seededUsers.teacher._id,
          status: "published",
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    seededCourses.push(course);
  }

  const courseOne = seededCourses[0];
  const courseOneLessonIds = courseOne.curriculum.flatMap((module) =>
    module.lessons.map((lesson) => String(lesson._id)),
  );
  const completionDate = new Date();
  for (const student of [seededUsers.studentOne, seededUsers.studentTwo]) {
    for (const course of seededCourses) {
      const completedLessons = student === seededUsers.studentOne && course._id.equals(courseOne._id)
        ? courseOneLessonIds
        : student === seededUsers.studentTwo && course._id.equals(seededCourses[1]._id)
          ? [String(course.curriculum[0].lessons[0]._id)]
          : [];
      const completed = completedLessons.length === course.curriculum
        .flatMap((module) => module.lessons)
        .length;
      await Enrollment.findOneAndUpdate(
        { student: student._id, course: course._id },
        {
          $set: {
            student: student._id,
            course: course._id,
            status: completed ? "completed" : "active",
            completedLessons,
            progressPercent: completed
              ? 100
              : Math.round(
                  (completedLessons.length
                    / course.curriculum.flatMap((module) => module.lessons).length)
                    * 100,
                ),
            completedAt: completed ? completionDate : null,
            lastAccessedAt: completionDate,
          },
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      );
    }
  }

  await Quiz.findOneAndUpdate(
    { _id: quizId },
    {
      $set: {
        course: courseOne._id,
        lesson: courseOne.curriculum[0].lessons[0]._id,
        teacher: seededUsers.teacher._id,
        title: "Web Foundations Checkpoint",
        description: "Review key ideas from the first module.",
        passingScore: 70,
        maxAttempts: 3,
        allowRetry: true,
        status: "published",
        questions: [{
          text: "Which element is best for the main page content?",
          type: "single",
          options: [
            { text: "<main>", isCorrect: true },
            { text: "<span>", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "The main element identifies the primary content of a page.",
          points: 1,
          order: 0,
        }],
      },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );

  const announcements = [
    {
      _id: seededAnnouncementIds[0],
      course: courseOne._id,
      teacher: seededUsers.teacher._id,
      title: "Welcome to Web Development Foundations",
      message: "Start with the first lesson and share questions in the course discussion.",
      pinned: true,
    },
    {
      _id: seededAnnouncementIds[1],
      course: seededCourses[1]._id,
      teacher: seededUsers.teacher._id,
      title: "Practice dataset available",
      message: "Use the lesson resources to find a small dataset for your practice.",
      pinned: false,
    },
  ];
  for (const announcement of announcements) {
    const { _id, ...announcementData } = announcement;
    await Announcement.findOneAndUpdate(
      { _id },
      { $set: announcementData },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  const discussions = [
    {
      _id: seededDiscussionIds[0],
      course: courseOne._id,
      lesson: courseOne.curriculum[0].lessons[0]._id,
      author: seededUsers.studentOne._id,
      body: "What is one practical way to check semantic structure?",
    },
    {
      _id: seededDiscussionIds[1],
      course: courseOne._id,
      lesson: courseOne.curriculum[0].lessons[0]._id,
      author: seededUsers.teacher._id,
      body: "Inspect the page outline and verify that each region has a clear purpose.",
    },
  ];
  for (const discussion of discussions) {
    const { _id, ...discussionData } = discussion;
    await Discussion.findOneAndUpdate(
      { _id },
      { $set: discussionData },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  console.log("EduFlow demo data is ready.");
  console.log(`Demo password for all accounts: ${demoPassword}`);
  console.table(usersToSeed.map(({ key, email, role }) => ({
    role,
    email,
    password: demoPassword,
    account: key,
  })));
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((argument) => argument !== "--reset")) {
    throw new Error("Supported option: --reset");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("The demo seed script cannot run with NODE_ENV=production.");
  }

  await connectDB();
  if (args.includes("--reset")) {
    await resetSeedData();
  }
  await seedData();
}

try {
  await main();
} catch (error) {
  console.error("Demo seeding failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
