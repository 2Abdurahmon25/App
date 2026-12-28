export function makeObjectId(namespaceHex, index) {
  const ns = String(namespaceHex).padStart(8, "0").slice(0, 8);
  const idx = Number(index).toString(16).padStart(16, "0").slice(-16);
  return `${ns}${idx}`;
}

/**
 * Build a deterministic, structured course + quiz pair.
 * @param {object} config
 */
export function buildCourse({
  courseIndex,
  category,
  difficulty = "beginner",
  title,
  description,
  objectives = [],
  modules = [],
  quizQuestions = [],
}) {
  const courseId = makeObjectId("65a00001", courseIndex);
  let lessonCounter = 0;

  const curriculum = modules.map((mod, mIdx) => {
    const moduleId = makeObjectId("65a00002", courseIndex * 100 + mIdx + 1);
    const lessons = mod.lessons.map((les, lIdx) => {
      lessonCounter += 1;
      const lessonId = les._id || makeObjectId("65a00003", courseIndex * 1000 + lessonCounter);
      const isFirstLesson = mIdx === 0 && lIdx === 0;
      return {
        _id: lessonId,
        title: les.title,
        description: les.description || `Explore ${les.title.toLowerCase()} with structured examples and practice.`,
        durationMinutes: les.durationMinutes || 15,
        videoUrl: les.videoUrl || "",
        freePreview: isFirstLesson ? true : Boolean(les.freePreview),
        content:
          les.content ||
          `# ${les.title}\n\n${les.description || `This lesson covers ${les.title.toLowerCase()} in ${title}.`}\n\n## Key Concepts\n- Core principles and terminology\n- Step-by-step worked example\n- Common pitfalls to avoid`,
        learningObjectives: les.learningObjectives || [
          `Understand the fundamentals of ${les.title.toLowerCase()}.`,
          `Apply ${les.title.toLowerCase()} in a guided exercise.`,
        ],
        practiceInstructions:
          les.practiceInstructions ||
          `Complete the short reflection and practice task for ${les.title}.`,
        takeaways: les.takeaways || [
          `Master the core idea behind ${les.title.toLowerCase()}.`,
          `Review key terms before advancing to the next lesson.`,
        ],
        flashcards: Array.isArray(les.flashcards) ? les.flashcards : [],
        resources: Array.isArray(les.resources) ? les.resources : [],
        status: "published",
      };
    });

    return {
      _id: moduleId,
      title: mod.title,
      description: mod.description || `Module ${mIdx + 1}: ${mod.title}`,
      lessons,
    };
  });

  const quizId = makeObjectId("65a00004", courseIndex);
  const questions = (quizQuestions.length ? quizQuestions : defaultQuestions(title, category)).map(
    (q, qIdx) => ({
      _id: makeObjectId("65a00005", courseIndex * 100 + qIdx + 1),
      type: q.type || "single",
      text: q.text,
      points: q.points || 10,
      hint: q.hint,
      explanation: q.explanation || "Review the lesson summary to reinforce this concept.",
      options: q.options || [
        { text: q.correctText || "Apply the structured principle taught in the lesson", isCorrect: true },
        { text: "Skip foundational steps and guess", isCorrect: false },
        { text: "Ignore feedback and avoid practice", isCorrect: false },
      ],
      correctBoolean: q.correctBoolean,
    }),
  );

  return {
    course: {
      _id: courseId,
      title,
      description,
      category,
      difficulty,
      learningObjectives: objectives.length
        ? objectives
        : [
            `Build a solid foundation in ${title}.`,
            `Apply core concepts through practical exercises and quizzes.`,
          ],
      translations: {
        en: {
          title,
          description,
          learningObjectives: objectives.length
            ? objectives
            : [
                `Build a solid foundation in ${title}.`,
                `Apply core concepts through practical exercises and quizzes.`,
              ],
        },
        uz: {
          title,
          description: `${title} bo‘yicha amaliy va tizimli kurs: ${description}`,
          learningObjectives: [
            `${title} bo‘yicha mustahkam asosiy bilimlarni egallash.`,
            `Asosiy tushunchalarni amaliy mashqlar va testlar orqali qo‘llash.`,
          ],
        },
        ru: {
          title,
          description: `Практический и структурированный курс «${title}»: ${description}`,
          learningObjectives: [
            `Сформировать прочную базу по курсу «${title}».`,
            `Закрепить ключевые концепции с помощью практических заданий и тестов.`,
          ],
        },
      },
      status: "published",
      curriculum,
    },
    quiz: {
      _id: quizId,
      course: courseId,
      title: `${title} — Mastery Check`,
      passingScore: 70,
      maxAttempts: 3,
      allowRetry: true,
      timeLimitMinutes: 15,
      questions,
    },
  };
}

function defaultQuestions(title, category) {
  return [
    {
      text: `What is the primary goal of ${title}?`,
      hint: `Think about the core skill or knowledge area of ${category}.`,
      explanation: `${title} focuses on building structured, practical mastery in ${category}.`,
      options: [
        { text: `Develop structured mastery and practical skills in ${title}`, isCorrect: true },
        { text: "Memorize unrelated facts without practice", isCorrect: false },
        { text: "Avoid testing your understanding", isCorrect: false },
      ],
    },
    {
      text: `Which study habit best supports progress in ${title}?`,
      hint: "Consistent active recall and small practice steps work best.",
      explanation: "Active practice and reviewing takeaways after each lesson cements understanding.",
      options: [
        { text: "Practicing with guided exercises and reviewing takeaways", isCorrect: true },
        { text: "Skipping all exercises and rushing to the end", isCorrect: false },
        { text: "Never checking your work", isCorrect: false },
      ],
    },
    {
      text: `When encountering a difficult concept in ${title}, what should you do first?`,
      hint: "Break the problem down into smaller, manageable parts.",
      explanation: "Breaking complex ideas into smaller steps makes them easier to reason through.",
      options: [
        { text: "Break the concept into smaller steps and test one piece at a time", isCorrect: true },
        { text: "Give up immediately", isCorrect: false },
        { text: "Guess randomly without reading", isCorrect: false },
      ],
    },
  ];
}
