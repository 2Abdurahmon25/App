import { languagesCourses } from "./languages.js";
import { softwareItCourses } from "./softwareIt.js";
import { mathematicsCourses } from "./mathematics.js";
import { chessStrategyCourses } from "./chessStrategy.js";
import { sciencesExamPrepCourses } from "./sciencesExamPrep.js";
import { businessFinanceCourses } from "./businessFinance.js";
import { designCreativityCourses } from "./designCreativity.js";
import { worldHumanitiesCourses } from "./worldHumanities.js";
import { thinkingStudyCourses } from "./thinkingStudy.js";
import { careerEverydayCourses } from "./careerEveryday.js";

export const SEED_CATEGORIES = [
  { slug: "languages", label: "Languages", items: languagesCourses },
  { slug: "software-it", label: "Software & IT", items: softwareItCourses },
  { slug: "mathematics", label: "Mathematics", items: mathematicsCourses },
  { slug: "chess-strategy", label: "Chess & Strategy", items: chessStrategyCourses },
  { slug: "sciences-exam-prep", label: "Sciences & Exam Prep", items: sciencesExamPrepCourses },
  { slug: "business-finance", label: "Business & Finance", items: businessFinanceCourses },
  { slug: "design-creativity", label: "Design & Creativity", items: designCreativityCourses },
  { slug: "world-humanities", label: "World Knowledge & Humanities", items: worldHumanitiesCourses },
  { slug: "thinking-study", label: "Thinking & Study Skills", items: thinkingStudyCourses },
  { slug: "career-everyday", label: "Career & Everyday Skills", items: careerEverydayCourses },
];

export function getSeedItems(categorySlug = "") {
  const normalized = String(categorySlug || "").trim().toLowerCase();
  if (!normalized) {
    return SEED_CATEGORIES.flatMap((cat) => cat.items);
  }
  const match = SEED_CATEGORIES.find(
    (cat) => cat.slug === normalized || cat.label.toLowerCase() === normalized,
  );
  if (!match) {
    const available = SEED_CATEGORIES.map((c) => c.slug).join(", ");
    throw new Error(`Unknown category "${categorySlug}". Available: ${available}`);
  }
  return match.items;
}
