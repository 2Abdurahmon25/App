import { buildCourse } from "./helpers.js";

const specs = [
  ["World History: Silk Road to Modernity", "beginner", "Trade networks, cultural exchange, and global turning points."],
  ["Central Asian History & Heritage", "beginner", "Samarkand, Bukhara, scholarship, and architectural legacies."],
  ["Introduction to Philosophy & Ethics", "beginner", "Virtue ethics, utilitarianism, and moral reasoning."],
  ["World Literature: Timeless Voices", "intermediate", "Themes, symbolism, and close reading across cultures."],
  ["Human Geography & Urbanization", "beginner", "Demographics, migration, and sustainable cities."],
  ["Introduction to Psychology", "beginner", "Memory, perception, motivation, and cognitive biases."],
  ["Sociology & Social Institutions", "beginner", "Culture, norms, inequality, and community dynamics."],
  ["Art History: Classical to Contemporary", "beginner", "Movements, patronage, and reading visual symbols."],
  ["Civics, Law & Media Literacy", "beginner", "Evaluating sources, civic institutions, and digital citizenship."],
  ["Comparative Mythology & Storytelling", "beginner", "Archetypes, oral traditions, and cultural motifs."],
];

export const worldHumanitiesCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 101 + idx,
    category: "World Knowledge & Humanities",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Historical & Cultural Context",
        lessons: [
          { title: "Primary Sources & Key Ideas", durationMinutes: 16 },
          { title: "Connections Across Eras", durationMinutes: 18 },
        ],
      },
      {
        title: "Analysis & Reflection",
        lessons: [
          { title: "Comparing Perspectives", durationMinutes: 20 },
          { title: "Synthesis & Takeaways", durationMinutes: 15 },
        ],
      },
    ],
  }),
);
