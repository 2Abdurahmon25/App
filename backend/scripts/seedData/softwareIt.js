import { buildCourse } from "./helpers.js";

const specs = [
  ["HTML & Semantic Web Foundations", "beginner", "Structure accessible web pages with semantic HTML5 elements."],
  ["Modern CSS: Flexbox, Grid & Responsive Design", "beginner", "Build fluid layouts, custom properties, and dark mode."],
  ["JavaScript Essentials: DOM & Events", "beginner", "Variables, functions, arrays, and interactive DOM updates."],
  ["Asynchronous JavaScript & Fetch API", "intermediate", "Promises, async/await, error handling, and REST APIs."],
  ["React 19: Components, Hooks & State", "intermediate", "Build modular UIs with state, effects, and custom hooks."],
  ["Node.js & Express Backend APIs", "intermediate", "Routing, middleware, validation, and RESTful architecture."],
  ["MongoDB & Mongoose Data Modeling", "intermediate", "Schemas, indexes, aggregation, and atomic updates."],
  ["SQL & Relational Database Design", "beginner", "Tables, joins, normalization, and query optimization."],
  ["Python Programming from Scratch", "beginner", "Control flow, data structures, functions, and file I/O."],
  ["Data Structures & Algorithms in Practice", "intermediate", "Arrays, hash maps, trees, graphs, and Big-O analysis."],
  ["Git & GitHub Collaborative Workflows", "beginner", "Commits, branching, rebasing, and pull request reviews."],
  ["Linux Command Line & Shell Scripting", "beginner", "Navigation, permissions, pipes, and automating tasks."],
  ["Docker & Containerization Basics", "intermediate", "Images, containers, Dockerfiles, and multi-service compose."],
  ["Web Security & OWASP Top 10", "intermediate", "XSS, CSRF, injection prevention, and secure auth flows."],
  ["Automated Testing with Vitest & Supertest", "intermediate", "Unit tests, integration tests, and mocking strategies."],
  ["TypeScript for JavaScript Developers", "intermediate", "Type inference, interfaces, generics, and strict mode."],
  ["System Design & Scalable Architectures", "advanced", "Caching, load balancing, queues, and database sharding."],
  ["Clean Code & Refactoring Patterns", "intermediate", "Naming, modularity, pure functions, and technical debt."],
];

export const softwareItCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 35 + idx,
    category: "Software & IT",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Foundations & Mental Models",
        lessons: [
          {
            title: "Core Concepts & Setup",
            durationMinutes: 18,
            resources: [
              {
                name: "MDN Web Docs",
                description: "Official web platform reference.",
                type: "documentation",
                url: "https://developer.mozilla.org/",
              },
            ],
          },
          { title: "Hands-On Walkthrough", durationMinutes: 22 },
        ],
      },
      {
        title: "Applied Patterns & Debugging",
        lessons: [
          { title: "Building a Mini-Feature", durationMinutes: 25 },
          { title: "Testing & Common Pitfalls", durationMinutes: 16 },
        ],
      },
    ],
  }),
);
