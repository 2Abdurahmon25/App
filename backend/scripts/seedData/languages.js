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

const flagshipQuizzes = {
  0: [
    {
      text: "Which greeting is polite at any time of day?",
      hint: "It works morning, afternoon, and evening.",
      explanation: "'Hello' is a polite, universal greeting.",
      options: [
        { text: "Hello", isCorrect: true },
        { text: "Goodnight", isCorrect: false },
        { text: "See you yesterday", isCorrect: false },
      ],
    },
    {
      text: "Choose the correct simple present sentence:",
      hint: "Third-person singular (she/he) takes -s.",
      explanation: "'She works' uses the -s ending for third-person singular.",
      options: [
        { text: "She works at a library.", isCorrect: true },
        { text: "She work at a library.", isCorrect: false },
        { text: "She working at a library.", isCorrect: false },
      ],
    },
    {
      text: "How do you ask someone's name politely?",
      hint: "Start with 'What'.",
      explanation: "'What is your name?' is the standard polite question.",
      options: [
        { text: "What is your name?", isCorrect: true },
        { text: "Where is your name?", isCorrect: false },
        { text: "Who name you?", isCorrect: false },
      ],
    },
  ],
  1: [
    {
      text: "Which sentence uses the past simple correctly?",
      hint: "The past of 'go' is irregular.",
      explanation: "'Went' is the past simple form of 'go'.",
      options: [
        { text: "We went to the market yesterday.", isCorrect: true },
        { text: "We goed to the market yesterday.", isCorrect: false },
        { text: "We going to the market yesterday.", isCorrect: false },
      ],
    },
    {
      text: "Which phrase is best for asking directions?",
      hint: "Start politely with 'Excuse me'.",
      explanation: "'Excuse me, how do I get to the station?' is polite and clear.",
      options: [
        { text: "Excuse me, how do I get to the station?", isCorrect: true },
        { text: "Give me station now.", isCorrect: false },
        { text: "Station is what?", isCorrect: false },
      ],
    },
    {
      text: "Choose the correct future plan using 'going to':",
      hint: "Subject + am/is/are + going to + base verb.",
      explanation: "'I am going to study tonight' follows the 'be going to' pattern.",
      options: [
        { text: "I am going to study tonight.", isCorrect: true },
        { text: "I going to study tonight.", isCorrect: false },
        { text: "I am go to study tonight.", isCorrect: false },
      ],
    },
  ],
  2: [
    {
      text: "Which phrase politely introduces an opinion?",
      hint: "Use 'In my view' or 'I think'.",
      explanation: "'In my view, this plan is practical' is polite and natural.",
      options: [
        { text: "In my view, this plan is practical.", isCorrect: true },
        { text: "You are wrong always.", isCorrect: false },
        { text: "Opinion is mine only.", isCorrect: false },
      ],
    },
    {
      text: "In a polite email, which closing is appropriate?",
      hint: "Best regards / Kind regards.",
      explanation: "'Best regards,' is a standard professional email closing.",
      options: [
        { text: "Best regards,", isCorrect: true },
        { text: "Bye forever,", isCorrect: false },
        { text: "Sent from nowhere,", isCorrect: false },
      ],
    },
    {
      text: "Choose the sentence with the correct conditional:",
      hint: "First conditional: If + present simple, will + verb.",
      explanation: "'If it rains, we will stay inside.'",
      options: [
        { text: "If it rains, we will stay inside.", isCorrect: true },
        { text: "If it will rain, we stay inside.", isCorrect: false },
        { text: "If it rained, we will stay inside.", isCorrect: false },
      ],
    },
  ],
  3: [
    {
      text: "Which linking word contrasts two ideas?",
      hint: "Think 'However' or 'Although'.",
      explanation: "'However' introduces a contrasting point.",
      options: [
        { text: "However", isCorrect: true },
        { text: "Therefore", isCorrect: false },
        { text: "Furthermore", isCorrect: false },
      ],
    },
    {
      text: "In formal writing, which phrasing is preferred?",
      hint: "Avoid slang and contractions.",
      explanation: "'The results indicate a clear trend' is formal and objective.",
      options: [
        { text: "The results indicate a clear trend.", isCorrect: true },
        { text: "The results are kinda cool.", isCorrect: false },
        { text: "Stuff went up a lot.", isCorrect: false },
      ],
    },
    {
      text: "What does 'nuanced' mean?",
      hint: "Subtle distinctions in meaning.",
      explanation: "Nuanced means showing subtle differences or shades of meaning.",
      options: [
        { text: "Showing subtle distinctions in meaning", isCorrect: true },
        { text: "Completely loud and obvious", isCorrect: false },
        { text: "Written without punctuation", isCorrect: false },
      ],
    },
  ],
  4: [
    {
      text: "What is the purpose of a counterargument in a persuasive essay?",
      hint: "It addresses opposing views fairly.",
      explanation: "Addressing a counterargument strengthens your thesis by showing balanced reasoning.",
      options: [
        { text: "To address and refute opposing views fairly", isCorrect: true },
        { text: "To contradict your own thesis", isCorrect: false },
        { text: "To add unrelated anecdotes", isCorrect: false },
      ],
    },
    {
      text: "Which sentence uses parallel structure?",
      hint: "All items in the list share the same grammatical form.",
      explanation: "'She enjoys reading, writing, and teaching' uses three gerunds.",
      options: [
        { text: "She enjoys reading, writing, and teaching.", isCorrect: true },
        { text: "She enjoys reading, to write, and teaches.", isCorrect: false },
        { text: "She enjoys read, writing, and to teach.", isCorrect: false },
      ],
    },
    {
      text: "Why is conciseness valued in executive presentations?",
      hint: "Respects the audience's attention.",
      explanation: "Concise language communicates key points clearly without clutter.",
      options: [
        { text: "It communicates key points clearly without clutter", isCorrect: true },
        { text: "It removes all supporting evidence", isCorrect: false },
        { text: "It makes slides harder to read", isCorrect: false },
      ],
    },
  ],
  5: [
    {
      text: "In IELTS Academic Writing Task 1, what should you always include?",
      hint: "Summarize the main trends.",
      explanation: "An overview paragraph summarizing key trends is essential for Task 1.",
      options: [
        { text: "An overview of the main trends", isCorrect: true },
        { text: "Your personal opinion on the topic", isCorrect: false },
        { text: "A fictional story", isCorrect: false },
      ],
    },
    {
      text: "What is 'scanning' in IELTS Reading?",
      hint: "Looking for specific names, dates, or numbers.",
      explanation: "Scanning means quickly locating specific details without reading every word.",
      options: [
        { text: "Quickly locating specific details like dates or names", isCorrect: true },
        { text: "Memorizing every word of the passage", isCorrect: false },
        { text: "Skipping the questions", isCorrect: false },
      ],
    },
    {
      text: "In IELTS Task 2, how many words should you write at minimum?",
      hint: "250 words.",
      explanation: "Task 2 requires at least 250 words.",
      options: [
        { text: "250 words", isCorrect: true },
        { text: "100 words", isCorrect: false },
        { text: "50 words", isCorrect: false },
      ],
    },
  ],
};

export const languagesCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 1 + idx,
    category: "Languages",
    difficulty,
    title,
    description,
    quizQuestions: flagshipQuizzes[idx] || [],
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
