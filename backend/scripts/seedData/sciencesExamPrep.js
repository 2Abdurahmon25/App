import { buildCourse } from "./helpers.js";

const specs = [
  ["Physics I: Mechanics & Motion", "beginner", "Kinematics, Newton's laws, work, energy, and momentum."],
  ["Physics II: Electricity & Magnetism", "intermediate", "Circuits, Ohm's law, magnetic fields, and induction."],
  ["General Chemistry: Atoms & Bonding", "beginner", "Periodic trends, stoichiometry, and chemical reactions."],
  ["Organic Chemistry Foundations", "intermediate", "Functional groups, nomenclature, and reaction mechanisms."],
  ["Cell Biology & Genetics", "beginner", "Cell organelles, DNA replication, and Mendelian inheritance."],
  ["Human Anatomy & Physiology", "intermediate", "Organ systems, homeostasis, and cellular respiration."],
  ["Earth Science & Climate Systems", "beginner", "Plate tectonics, atmosphere, and the carbon cycle."],
  ["Astronomy & Space Exploration", "beginner", "Solar system, stellar lifecycles, and exoplanets."],
  ["SAT Math & Evidence-Based Reading Prep", "intermediate", "Pacing, algebraic shortcuts, and passage analysis."],
  ["DTM / University Entrance Math Prep", "intermediate", "High-yield problem types, time management, and accuracy."],
  ["Scientific Method & Lab Data Analysis", "beginner", "Variables, controls, error bars, and interpreting graphs."],
  ["Environmental Science & Sustainability", "beginner", "Ecosystems, renewable energy, and resource management."],
];

export const sciencesExamPrepCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 69 + idx,
    category: "Sciences & Exam Prep",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Core Principles & Models",
        lessons: [
          { title: "Foundational Concepts", durationMinutes: 18 },
          { title: "Formulas & Diagrams in Context", durationMinutes: 20 },
        ],
      },
      {
        title: "Exam-Style Practice",
        lessons: [
          { title: "Timed Problem Walkthrough", durationMinutes: 22 },
          { title: "Error Analysis & Review", durationMinutes: 15 },
        ],
      },
    ],
  }),
);
