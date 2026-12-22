import { buildCourse } from "./helpers.js";

const specs = [
  ["Personal Finance & Budgeting Basics", "beginner", "Track cash flow, build an emergency fund, and avoid debt traps."],
  ["Financial Accounting Fundamentals", "beginner", "Balance sheets, income statements, and cash flow statements."],
  ["Microeconomics: Supply, Demand & Markets", "beginner", "Price elasticity, consumer choice, and market equilibrium."],
  ["Macroeconomics: Inflation, GDP & Policy", "intermediate", "Monetary policy, fiscal policy, and economic indicators."],
  ["Entrepreneurship & Lean Validation", "beginner", "Customer discovery, MVPs, and unit economics."],
  ["Product Management Essentials", "intermediate", "User research, prioritization frameworks, and roadmaps."],
  ["Digital Marketing & Analytics", "beginner", "Positioning, conversion funnels, and measuring ROI."],
  ["Negotiation & Persuasion Skills", "intermediate", "BATNA, anchoring, active listening, and win-win agreements."],
  ["Project Management: Agile & Scrum", "beginner", "Sprints, backlogs, retrospectives, and risk tracking."],
  ["Spreadsheet Modeling for Business", "intermediate", "Pivot tables, lookup formulas, and scenario analysis."],
];

export const businessFinanceCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 81 + idx,
    category: "Business & Finance",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Core Frameworks",
        lessons: [
          { title: "Key Terms & Mental Models", durationMinutes: 16 },
          { title: "Real-World Case Breakdown", durationMinutes: 20 },
        ],
      },
      {
        title: "Practical Application",
        lessons: [
          { title: "Decision-Making Exercise", durationMinutes: 18 },
          { title: "Metrics & Common Pitfalls", durationMinutes: 15 },
        ],
      },
    ],
  }),
);
