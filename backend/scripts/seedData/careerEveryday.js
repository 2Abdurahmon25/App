import { buildCourse } from "./helpers.js";

const specs = [
  ["Resume, Portfolio & Interview Prep", "beginner", "Craft impact bullets, STAR stories, and confident answers."],
  ["Public Speaking & Clear Presentations", "beginner", "Structure a talk, manage nerves, and design clean slides."],
  ["Workplace Communication & Teamwork", "beginner", "Async updates, constructive feedback, and meeting hygiene."],
  ["Time Management & Goal Setting", "beginner", "Weekly planning, prioritization, and realistic milestones."],
  ["Digital Productivity & Cloud Tools", "beginner", "File organization, keyboard shortcuts, and collaboration."],
  ["Everyday Financial & Legal Literacy", "beginner", "Contracts, taxes, consumer rights, and scam prevention."],
];

export const careerEverydayCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 119 + idx,
    category: "Career & Everyday Skills",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Core Principles",
        lessons: [
          { title: "Essential Habits & Templates", durationMinutes: 15 },
          { title: "Real-World Scenarios", durationMinutes: 18 },
        ],
      },
      {
        title: "Action Plan",
        lessons: [
          { title: "Guided Self-Assessment", durationMinutes: 16 },
          { title: "Next Steps Checklist", durationMinutes: 14 },
        ],
      },
    ],
  }),
);
