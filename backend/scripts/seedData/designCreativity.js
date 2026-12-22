import { buildCourse } from "./helpers.js";

const specs = [
  ["UI/UX Design Foundations", "beginner", "User flows, wireframing, visual hierarchy, and usability."],
  ["Typography & Editorial Layout", "beginner", "Type pairing, line height, grids, and readable hierarchy."],
  ["Color Theory & Accessible Palettes", "beginner", "Contrast ratios, hue/saturation balance, and dark mode."],
  ["Figma for Interface Prototyping", "intermediate", "Components, auto-layout, variants, and clickable prototypes."],
  ["Graphic Design & Visual Storytelling", "beginner", "Composition, balance, focal points, and brand consistency."],
  ["Design Thinking & Rapid Ideation", "beginner", "Empathize, define, ideate, prototype, and test with users."],
  ["Creative Writing: Short Fiction Craft", "beginner", "Character arc, pacing, dialogue, and showing vs. telling."],
  ["Photography Composition & Lighting", "beginner", "Rule of thirds, exposure triangle, and natural light."],
  ["Video Editing & Pacing Basics", "beginner", "Storyboarding, cuts, audio levels, and narrative flow."],
  ["Digital Illustration Fundamentals", "intermediate", "Line weight, shading, perspective, and color blocking."],
];

export const designCreativityCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 91 + idx,
    category: "Design & Creativity",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Visual & Creative Principles",
        lessons: [
          { title: "Core Elements & Critique", durationMinutes: 16 },
          { title: "Guided Studio Exercise", durationMinutes: 20 },
        ],
      },
      {
        title: "Portfolio & Iteration",
        lessons: [
          { title: "Refining Your Draft", durationMinutes: 18 },
          { title: "Accessibility & Polish", durationMinutes: 15 },
        ],
      },
    ],
  }),
);
