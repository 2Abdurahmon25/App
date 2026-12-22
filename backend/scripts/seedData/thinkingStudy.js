import { buildCourse } from "./helpers.js";

const specs = [
  ["Critical Thinking & Logical Fallacies", "beginner", "Spot strawmen, false dilemmas, and evaluate evidence."],
  ["Memory Techniques & Spaced Repetition", "beginner", "Active recall, memory palaces, and flashcards that stick."],
  ["Deep Work & Focus Habits", "beginner", "Time-blocking, reducing context switching, and sustainable routines."],
  ["Speed Reading & Active Note-Taking", "beginner", "Cornell notes, concept mapping, and summarizing chapters."],
  ["Academic Writing & Research Methods", "intermediate", "Thesis statements, citations, and structuring arguments."],
  ["Problem-Solving & First Principles", "intermediate", "Deconstruct complex problems and test assumptions."],
  ["Systems Thinking for Everyday Life", "intermediate", "Feedback loops, bottlenecks, and second-order effects."],
  ["Exam Strategy & Test Anxiety Control", "beginner", "Pacing, triage, and calm focus under time pressure."],
];

export const thinkingStudyCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 111 + idx,
    category: "Thinking & Study Skills",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Cognitive Foundations",
        lessons: [
          { title: "How Learning & Attention Work", durationMinutes: 15 },
          { title: "Core Technique Walkthrough", durationMinutes: 18 },
        ],
      },
      {
        title: "Daily Practice Systems",
        lessons: [
          { title: "Building a Weekly Routine", durationMinutes: 16 },
          { title: "Measuring Progress", durationMinutes: 14 },
        ],
      },
    ],
  }),
);
