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

const flagshipQuizzes = {
  0: [
    {
      text: "What is 25% of 80?",
      hint: "25% is one quarter (divide by 4).",
      explanation: "80 ÷ 4 = 20.",
      options: [
        { text: "20", isCorrect: true },
        { text: "16", isCorrect: false },
        { text: "25", isCorrect: false },
      ],
    },
    {
      text: "Which fraction is equivalent to 0.75?",
      hint: "75/100 simplifies by dividing numerator and denominator by 25.",
      explanation: "75/100 = 3/4.",
      options: [
        { text: "3/4", isCorrect: true },
        { text: "2/3", isCorrect: false },
        { text: "4/5", isCorrect: false },
      ],
    },
    {
      text: "If a ratio of boys to girls is 2:3 and there are 10 boys, how many girls are there?",
      hint: "Multiply both parts of 2:3 by 5.",
      explanation: "2 × 5 = 10 boys, so 3 × 5 = 15 girls.",
      options: [
        { text: "15", isCorrect: true },
        { text: "12", isCorrect: false },
        { text: "18", isCorrect: false },
      ],
    },
  ],
  1: [
    {
      text: "Solve for x: 3x + 5 = 20",
      hint: "Subtract 5 from both sides first.",
      explanation: "3x = 15, so x = 5.",
      options: [
        { text: "x = 5", isCorrect: true },
        { text: "x = 3", isCorrect: false },
        { text: "x = 8", isCorrect: false },
      ],
    },
    {
      text: "When you multiply both sides of an inequality by -1, what happens to the inequality sign?",
      hint: "For example, 2 < 5 becomes -2 > -5.",
      explanation: "Multiplying or dividing by a negative number reverses the inequality sign.",
      options: [
        { text: "It reverses direction", isCorrect: true },
        { text: "It stays the same", isCorrect: false },
        { text: "It becomes an equals sign", isCorrect: false },
      ],
    },
    {
      text: "Which expression represents '7 less than twice a number n'?",
      hint: "Twice a number is 2n; 7 less means subtract 7.",
      explanation: "2n - 7.",
      options: [
        { text: "2n - 7", isCorrect: true },
        { text: "7 - 2n", isCorrect: false },
        { text: "2(n - 7)", isCorrect: false },
      ],
    },
  ],
  2: [
    {
      text: "In y = mx + b, what does 'm' represent?",
      hint: "It measures steepness (rise over run).",
      explanation: "m is the slope of the line, and b is the y-intercept.",
      options: [
        { text: "The slope of the line", isCorrect: true },
        { text: "The y-intercept", isCorrect: false },
        { text: "The x-intercept", isCorrect: false },
      ],
    },
    {
      text: "What is the vertex of the parabola y = (x - 3)^2 + 2?",
      hint: "Vertex form is y = (x - h)^2 + k.",
      explanation: "h = 3 and k = 2, so the vertex is (3, 2).",
      options: [
        { text: "(3, 2)", isCorrect: true },
        { text: "(-3, 2)", isCorrect: false },
        { text: "(2, 3)", isCorrect: false },
      ],
    },
    {
      text: "Two lines with the same slope and different y-intercepts are:",
      hint: "They never intersect.",
      explanation: "Lines with equal slopes and different intercepts are parallel.",
      options: [
        { text: "Parallel", isCorrect: true },
        { text: "Perpendicular", isCorrect: false },
        { text: "Identical", isCorrect: false },
      ],
    },
  ],
  3: [
    {
      text: "What is log_10(1000)?",
      hint: "10 raised to what power equals 1000?",
      explanation: "10^3 = 1000, so log_10(1000) = 3.",
      options: [
        { text: "3", isCorrect: true },
        { text: "10", isCorrect: false },
        { text: "100", isCorrect: false },
      ],
    },
    {
      text: "What is i^2 where i is the imaginary unit?",
      hint: "By definition, i = sqrt(-1).",
      explanation: "i^2 = -1.",
      options: [
        { text: "-1", isCorrect: true },
        { text: "1", isCorrect: false },
        { text: "0", isCorrect: false },
      ],
    },
    {
      text: "If a polynomial has degree 3, how many roots does it have (counting multiplicity and complex roots)?",
      hint: "Fundamental Theorem of Algebra.",
      explanation: "A degree-n polynomial has exactly n roots in the complex numbers.",
      options: [
        { text: "3", isCorrect: true },
        { text: "2", isCorrect: false },
        { text: "4", isCorrect: false },
      ],
    },
  ],
};

export const mathematicsCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 53 + idx,
    category: "Mathematics",
    difficulty,
    title,
    description,
    quizQuestions: flagshipQuizzes[idx] || [],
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
