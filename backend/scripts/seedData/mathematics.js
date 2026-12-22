import { buildCourse } from "./helpers.js";

const specs = [
  ["Arithmetic & Number Sense Mastery", "beginner", "Fractions, percentages, ratios, and mental math fluency."],
  ["Pre-Algebra: Equations & Inequalities", "beginner", "Variables, linear equations, and word problem translation."],
  ["Algebra I: Functions & Graphing", "beginner", "Linear functions, systems of equations, and quadratics."],
  ["Algebra II: Polynomials & Logarithms", "intermediate", "Exponentials, logarithms, and complex numbers."],
  ["Euclidean Geometry & Proofs", "intermediate", "Triangles, circles, congruence, and deductive reasoning."],
  ["Trigonometry & Periodic Functions", "intermediate", "Unit circle, identities, and modeling waves."],
  ["Calculus I: Limits & Derivatives", "intermediate", "Rates of change, differentiation rules, and optimization."],
  ["Calculus II: Integrals & Series", "advanced", "Antiderivatives, area under curves, and Taylor series."],
  ["Linear Algebra: Vectors & Matrices", "intermediate", "Matrix operations, eigenvalues, and linear transformations."],
  ["Probability & Applied Statistics", "intermediate", "Distributions, expected value, hypothesis testing, and bias."],
];

export const mathematicsCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 53 + idx,
    category: "Mathematics",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Core Definitions & Intuition",
        lessons: [
          { title: "Visualizing the Core Idea", durationMinutes: 16 },
          { title: "Worked Step-by-Step Examples", durationMinutes: 20 },
        ],
      },
      {
        title: "Problem Solving & Applications",
        lessons: [
          { title: "Guided Practice Problems", durationMinutes: 22 },
          { title: "Common Mistakes & Checks", durationMinutes: 14 },
        ],
      },
    ],
  }),
);
