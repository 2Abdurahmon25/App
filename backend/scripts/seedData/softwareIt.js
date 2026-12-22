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

const flagshipQuizzes = {
  0: [
    {
      text: "Which HTML element is best for the main navigation links of a page?",
      hint: "Use the semantic landmark named after navigation.",
      explanation: "<nav> communicates a navigation landmark to browsers and screen readers.",
      options: [
        { text: "<nav>", isCorrect: true },
        { text: "<div>", isCorrect: false },
        { text: "<span>", isCorrect: false },
      ],
    },
    {
      text: "Why should every informative <img> have an alt attribute?",
      hint: "Think about screen readers and broken images.",
      explanation: "alt text provides an accessible description when images fail to load or are read by assistive tech.",
      options: [
        { text: "For screen readers and fallback text if the image fails to load", isCorrect: true },
        { text: "To make the image file size smaller", isCorrect: false },
        { text: "To center the image automatically", isCorrect: false },
      ],
    },
    {
      text: "How many <h1> elements should a typical page's main heading hierarchy start with?",
      hint: "One primary top-level heading.",
      explanation: "A single primary <h1> gives a clear document outline.",
      options: [
        { text: "One primary <h1>", isCorrect: true },
        { text: "At least five <h1>s", isCorrect: false },
        { text: "None; use <h6> first", isCorrect: false },
      ],
    },
  ],
  1: [
    {
      text: "Which CSS property turns an element into a flex container?",
      hint: "Use the display property.",
      explanation: "display: flex enables Flexbox layout on the container's direct children.",
      options: [
        { text: "display: flex", isCorrect: true },
        { text: "position: flex", isCorrect: false },
        { text: "float: flex", isCorrect: false },
      ],
    },
    {
      text: "In CSS Grid, what does `1fr` represent?",
      hint: "fr stands for fraction.",
      explanation: "1fr represents one fraction of the available space in the grid container.",
      options: [
        { text: "One fraction of the available space", isCorrect: true },
        { text: "One fixed pixel", isCorrect: false },
        { text: "One font-relative rem", isCorrect: false },
      ],
    },
    {
      text: "Which unit scales relative to the root <html> font size?",
      hint: "Think 'root em'.",
      explanation: "rem is relative to the root element's font-size.",
      options: [
        { text: "rem", isCorrect: true },
        { text: "px", isCorrect: false },
        { text: "vh", isCorrect: false },
      ],
    },
  ],
  2: [
    {
      text: "Which method attaches an event handler without overwriting existing listeners?",
      hint: "It is called on a DOM element with an event name and callback.",
      explanation: "addEventListener allows multiple handlers for the same event.",
      options: [
        { text: "element.addEventListener()", isCorrect: true },
        { text: "element.onclick =", isCorrect: false },
        { text: "element.triggerEvent()", isCorrect: false },
      ],
    },
    {
      text: "Which array method creates a new array with only elements that pass a test?",
      hint: "It filters elements.",
      explanation: "Array.prototype.filter returns a new array of matching elements.",
      options: [
        { text: "filter()", isCorrect: true },
        { text: "forEach()", isCorrect: false },
        { text: "push()", isCorrect: false },
      ],
    },
    {
      text: "What does `event.preventDefault()` do?",
      hint: "For example, stopping a form from reloading the page.",
      explanation: "preventDefault() cancels the browser's default action for that event.",
      options: [
        { text: "Cancels the browser's default action for the event", isCorrect: true },
        { text: "Deletes the DOM node", isCorrect: false },
        { text: "Reloads the current tab", isCorrect: false },
      ],
    },
  ],
  3: [
    {
      text: "What does an `async` function always return?",
      hint: "Even if you return a plain value, it is wrapped.",
      explanation: "An async function always returns a Promise.",
      options: [
        { text: "A Promise", isCorrect: true },
        { text: "A synchronous string", isCorrect: false },
        { text: "An array", isCorrect: false },
      ],
    },
    {
      text: "With `fetch()`, does a 404 HTTP status reject the Promise automatically?",
      hint: "fetch() only rejects on network failures.",
      explanation: "fetch() resolves on HTTP 404/500; you must check response.ok.",
      options: [
        { text: "No — you must check response.ok", isCorrect: true },
        { text: "Yes, it always throws", isCorrect: false },
        { text: "Only on GET requests", isCorrect: false },
      ],
    },
    {
      text: "Which helper runs multiple Promises in parallel and waits for all to fulfill?",
      hint: "Promise.all(...)",
      explanation: "Promise.all resolves when all input promises resolve (or rejects on the first rejection).",
      options: [
        { text: "Promise.all()", isCorrect: true },
        { text: "Promise.race()", isCorrect: false },
        { text: "Promise.resolve()", isCorrect: false },
      ],
    },
  ],
  4: [
    {
      text: "Why should React list items have a stable `key` prop?",
      hint: "React uses keys to match items across renders.",
      explanation: "Stable keys help React identify which items changed, were added, or were removed.",
      options: [
        { text: "So React can track item identity across re-renders", isCorrect: true },
        { text: "To style the element with CSS", isCorrect: false },
        { text: "To encrypt component props", isCorrect: false },
      ],
    },
    {
      text: "Which hook stores local component state that triggers a re-render when updated?",
      hint: "useState",
      explanation: "useState returns [value, setter] and schedules a re-render on update.",
      options: [
        { text: "useState", isCorrect: true },
        { text: "useRef", isCorrect: false },
        { text: "useMemo", isCorrect: false },
      ],
    },
    {
      text: "What should a `useEffect` cleanup function do?",
      hint: "Think about subscriptions, timers, or event listeners.",
      explanation: "Cleanup functions unsubscribe or clear timers/listeners before re-running or unmounting.",
      options: [
        { text: "Clear timers, listeners, or subscriptions", isCorrect: true },
        { text: "Delete the component file", isCorrect: false },
        { text: "Force an infinite loop", isCorrect: false },
      ],
    },
  ],
  5: [
    {
      text: "In Express, what is the purpose of `next(error)`?",
      hint: "It forwards errors to Express's error-handling middleware.",
      explanation: "Calling next(error) skips remaining normal routes and invokes error-handling middleware.",
      options: [
        { text: "Pass the error to Express error-handling middleware", isCorrect: true },
        { text: "Restart the Node.js process", isCorrect: false },
        { text: "Send a 200 OK response", isCorrect: false },
      ],
    },
    {
      text: "Which HTTP status code is standard for a newly created resource?",
      hint: "201",
      explanation: "201 Created indicates a new resource was successfully created.",
      options: [
        { text: "201 Created", isCorrect: true },
        { text: "204 No Content", isCorrect: false },
        { text: "404 Not Found", isCorrect: false },
      ],
    },
    {
      text: "Why should you validate request bodies before writing to the database?",
      hint: "Prevent malformed data and injection.",
      explanation: "Schema validation rejects malformed inputs early with clear 400 errors.",
      options: [
        { text: "To reject malformed or unsafe inputs before persistence", isCorrect: true },
        { text: "To slow down the API", isCorrect: false },
        { text: "To bypass authentication", isCorrect: false },
      ],
    },
  ],
};

export const softwareItCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 35 + idx,
    category: "Software & IT",
    difficulty,
    title,
    description,
    quizQuestions: flagshipQuizzes[idx] || [],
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
