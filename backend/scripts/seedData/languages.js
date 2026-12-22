import { buildCourse } from "./helpers.js";

const specs = [
  ["English A1: Everyday Foundations", "beginner", "Greetings, introductions, numbers, and simple present sentences."],
  ["English A2: Daily Routines & Travel", "beginner", "Past simple, future plans, shopping, and asking for directions."],
  ["English B1: Confident Conversations", "intermediate", "Express opinions, handle travel situations, and write clear emails."],
  ["English B2: Academic & Workplace Fluency", "intermediate", "Structured arguments, formal writing, and nuanced listening."],
  ["English C1: Advanced Rhetoric & Precision", "advanced", "Idiomatic nuance, persuasive essays, and executive presentations."],
  ["IELTS Academic: Reading & Writing", "intermediate", "Task 1 data commentary, Task 2 essays, and skimming/scanning."],
  ["IELTS Speaking & Listening Mastery", "intermediate", "Fluency strategies, coherence markers, and note-taking."],
  ["Business English & Professional Emails", "intermediate", "Meetings, negotiations, status updates, and polite requests."],
  ["English Pronunciation & Phonetics", "beginner", "Vowel contrasts, word stress, intonation, and connected speech."],
  ["Uzbek for Beginners (O'zbek tili A1)", "beginner", "Alphabet, vowel harmony, greetings, and everyday phrases."],
  ["Uzbek A2: Everyday Conversation", "beginner", "Market dialogues, family, time expressions, and past tense."],
  ["Uzbek B1: Grammar & Storytelling", "intermediate", "Complex suffixes, participles, and reading short articles."],
  ["Business Uzbek & Formal Correspondence", "intermediate", "Official letters, polite honorifics, and workplace vocabulary."],
  ["Russian A1: Cyrillic & Core Phrases", "beginner", "Cyrillic alphabet, pronunciation, gender, and basic dialogues."],
  ["Russian A2: Cases & Daily Life", "beginner", "Nominative, accusative, prepositional cases, and verb aspects."],
  ["Russian B1: Fluent Reading & Speaking", "intermediate", "All six cases in context, motion verbs, and news reading."],
  ["Russian B2: Literature & Media", "advanced", "Complex syntax, idioms, and summarizing long-form articles."],
  ["Spanish A1: Hola & Essentials", "beginner", "Pronunciation, ser vs. estar, and present tense verbs."],
  ["Spanish A2: Past Tenses & Travel", "beginner", "Preterite vs. imperfect, ordering food, and directions."],
  ["Spanish B1: Subjunctive & Conversation", "intermediate", "Expressing wishes, doubts, and storytelling across tenses."],
  ["French A1: Bonjour & Pronunciation", "beginner", "Nasal vowels, articles, avoir/être, and café dialogues."],
  ["French A2: Everyday Stories", "beginner", "Passé composé, imparfait, and describing experiences."],
  ["French B1: Nuance & Culture", "intermediate", "Pronouns, conditional mood, and structured discussions."],
  ["German A1: Foundations & Word Order", "beginner", "V2 word order, articles, and everyday introductions."],
  ["German A2: Cases & Separable Verbs", "beginner", "Dative/accusative prepositions and Perfekt tense."],
  ["German B1: Complex Clauses & Work", "intermediate", "Subordinate clauses, passive voice, and workplace German."],
  ["Arabic A1: Script & Core Greetings", "beginner", "Arabic alphabet, connecting letters, and polite expressions."],
  ["Arabic A2: Modern Standard Essentials", "beginner", "Nominal sentences, basic verb patterns, and reading signs."],
  ["Turkish A1: Vowel Harmony & Basics", "beginner", "Agglutination, greetings, numbers, and present continuous."],
  ["Turkish A2: Everyday Dialogues", "beginner", "Past tense, locatives, and navigating Istanbul."],
  ["Japanese A1: Hiragana, Katakana & Basics", "beginner", "Kana mastery, particles wa/ga/o, and polite desu/masu."],
  ["Korean A1: Hangul & Core Grammar", "beginner", "Hangul blocks, subject/object markers, and honorifics."],
  ["Mandarin Chinese A1: Pinyin & Tones", "beginner", "Four tones, Pinyin, measure words, and basic characters."],
  ["Translation & Bilingual Writing Craft", "advanced", "Register, idiomatic equivalence, and editing translated prose."],
];

export const languagesCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 1 + idx,
    category: "Languages",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Core Sounds, Script & Vocabulary",
        lessons: [
          {
            title: "Sound System & High-Frequency Phrases",
            durationMinutes: 16,
            flashcards: [
              { front: "Active Recall", back: "Testing yourself from memory before checking notes." },
              { front: "Spaced Repetition", back: "Reviewing words at increasing intervals for long-term retention." },
            ],
          },
          { title: "Essential Sentence Patterns", durationMinutes: 18 },
        ],
      },
      {
        title: "Real-World Dialogues & Practice",
        lessons: [
          { title: "Guided Conversation Scenarios", durationMinutes: 20 },
          { title: "Short Reading & Listening Check", durationMinutes: 15 },
        ],
      },
    ],
  }),
);
