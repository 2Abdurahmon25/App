const jsonContent = (schema) => ({
  "application/json": { schema },
});

const errorResponse = {
  description: "Xatolik javobi",
  content: jsonContent({ $ref: "#/components/schemas/Error" }),
};

const bearerAuth = [{ bearerAuth: [] }];

const idParam = (name) => ({
  name,
  in: "path",
  required: true,
  schema: { type: "string" },
});

const courseIdParam = idParam("courseId");
const lessonIdParam = idParam("lessonId");
const quizIdParam = idParam("quizId");
const announcementIdParam = idParam("announcementId");
const discussionIdParam = idParam("discussionId");
const noteIdParam = idParam("noteId");

const ok = (description, schema) => ({
  description,
  content: schema ? jsonContent(schema) : undefined,
});

const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Academia LMS API",
    version: "1.0.0",
    description:
      "Academia ta’lim boshqaruv tizimining REST API hujjati. Autentifikatsiya JWT bearer token va HttpOnly refresh cookie orqali amalga oshiriladi.",
  },
  servers: [{ url: "/api", description: "Joriy API server" }],
  tags: [
    { name: "Auth", description: "Ro‘yxatdan o‘tish, kirish va profil" },
    { name: "Telegram", description: "Telegram bot hisobini bog‘lash" },
    { name: "Courses", description: "Kurslar katalogi va boshqaruvi" },
    { name: "Enrollments", description: "Kursga yozilish va dars jarayoni" },
    { name: "Learning", description: "Quizlar, e’lonlar, muloqot, qaydlar, xatcho‘plar va sharhlar" },
    { name: "Teacher", description: "O‘qituvchi paneli" },
    { name: "Admin", description: "Administrator paneli" },
    { name: "Rewards", description: "Olmos balansi va tarixi" },
    { name: "Shop", description: "Olmos do‘koni (faqat ramkalar va fonlar)" },
    { name: "Leaderboard", description: "Hududiy reyting (faqat umrboqiy topilgan olmoslar)" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      Error: {
        type: "object",
        properties: { message: { type: "string" } },
        required: ["message"],
      },
      User: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          email: { type: "string", format: "email" },
          role: { type: "string", enum: ["student", "teacher", "admin"] },
          region: { type: "string", maxLength: 60 },
          sparksBalance: { type: "integer", minimum: 0 },
          sparksEarnedTotal: { type: "integer", minimum: 0 },
          streakCurrent: { type: "integer", minimum: 0 },
          streakBest: { type: "integer", minimum: 0 },
          dailyGoalLessons: { type: "integer", minimum: 1, maximum: 10 },
          hintTokens: { type: "integer", minimum: 0, maximum: 20 },
          streakFreezes: { type: "integer", minimum: 0, maximum: 2 },
          equippedFrame: { type: "string", enum: ["none", "bronze", "silver", "gold", "emerald", "aurora", "obsidian"] },
          equippedBackground: { type: "string", enum: ["default", "paper", "forest", "dusk", "amber", "slate", "ocean"] },
          ownedCosmetics: { type: "array", items: { type: "string" } },
          profile: { $ref: "#/components/schemas/UserProfile" },
        },
      },
      UserProfile: {
        type: "object",
        properties: {
          avatarColor: { type: "string", enum: ["forest", "ocean", "violet", "amber", "rose", "slate"] },
          avatarIcon: { type: "string", enum: ["", "🎓", "📚", "♟️", "💡", "🚀", "🌱", "🎨", "🏆"] },
          bio: { type: "string", maxLength: 240 },
          theme: { type: "string", enum: ["light", "dark"] },
          language: { type: "string", enum: ["uz", "ru", "en"] },
        },
      },
      AuthResponse: {
        type: "object",
        properties: {
          accessToken: { type: "string" },
          user: { $ref: "#/components/schemas/User" },
        },
      },
      RegisterRequest: {
        type: "object",
        required: ["name", "email", "password"],
        properties: {
          name: { type: "string", maxLength: 80 },
          email: { type: "string", format: "email" },
          password: { type: "string", minLength: 8 },
        },
      },
      LoginRequest: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string" },
          rememberMe: { type: "boolean", default: true },
        },
      },
      Course: {
        type: "object",
        properties: {
          _id: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          difficulty: { type: "string", enum: ["beginner", "intermediate", "advanced"] },
          coverImage: { type: "string" },
          status: { type: "string", enum: ["draft", "published"] },
          curriculum: { type: "array", items: { type: "object" } },
          teacher: { $ref: "#/components/schemas/User" },
        },
      },
      Enrollment: {
        type: "object",
        properties: {
          _id: { type: "string" },
          student: { type: "string" },
          course: { type: "string" },
          status: { type: "string", enum: ["active", "completed"] },
          completedLessons: { type: "array", items: { type: "string" } },
          progressPercent: { type: "number", minimum: 0, maximum: 100 },
        },
      },
      Quiz: {
        type: "object",
        properties: {
          _id: { type: "string" },
          title: { type: "string" },
          status: { type: "string", enum: ["draft", "published"] },
          passingScore: { type: "number" },
          maxAttempts: { type: "number" },
          questions: { type: "array", items: { type: "object" } },
        },
      },
      QuizAttempt: {
        type: "object",
        properties: {
          _id: { type: "string" },
          quiz: { type: "string" },
          course: { type: "string" },
          student: { type: "string" },
          score: { type: "number" },
          passed: { type: "boolean" },
          livesRemaining: { type: "integer", minimum: 0, maximum: 3 },
          mistakesCount: { type: "integer", minimum: 0 },
          sparksAwarded: { type: "integer", minimum: 0 },
          hintsUsedQuestionIds: { type: "array", items: { type: "string" } },
          rewardClaimed: { type: "boolean" },
          status: { type: "string", enum: ["active", "submitted", "expired"] },
        },
      },
      Announcement: {
        type: "object",
        properties: {
          _id: { type: "string" },
          course: { type: "string" },
          teacher: { type: "string" },
          title: { type: "string" },
          message: { type: "string" },
          pinned: { type: "boolean" },
        },
      },
      Discussion: {
        type: "object",
        properties: {
          _id: { type: "string" },
          course: { type: "string" },
          lesson: { type: "string" },
          author: { $ref: "#/components/schemas/User" },
          body: { type: "string" },
          parent: { type: "string", nullable: true },
        },
      },
      LessonNote: {
        type: "object",
        properties: {
          _id: { type: "string" },
          course: { type: "string" },
          lesson: { type: "string" },
          student: { type: "string" },
          body: { type: "string" },
        },
      },
      LessonBookmark: {
        type: "object",
        properties: {
          _id: { type: "string" },
          course: { type: "string" },
          lesson: { type: "string" },
          student: { type: "string" },
        },
      },
      CourseReview: {
        type: "object",
        properties: {
          _id: { type: "string" },
          course: { type: "string" },
          student: { $ref: "#/components/schemas/User" },
          rating: { type: "integer", minimum: 1, maximum: 5 },
          comment: { type: "string" },
        },
      },
      SparkTransaction: {
        type: "object",
        properties: {
          id: { type: "string" },
          type: { type: "string", enum: ["quiz_reward", "lesson_bonus", "store_purchase", "hint_used", "streak_freeze_used"] },
          amount: { type: "integer" },
          balanceAfter: { type: "integer", minimum: 0 },
          sourceType: { type: "string" },
          sourceId: { type: "string" },
          metadata: { type: "object" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      RewardsSummary: {
        type: "object",
        properties: {
          sparksBalance: { type: "integer", minimum: 0 },
          sparksEarnedTotal: { type: "integer", minimum: 0 },
          region: { type: "string", maxLength: 60 },
          streakCurrent: { type: "integer", minimum: 0 },
          streakBest: { type: "integer", minimum: 0 },
          lastActivityDate: { type: "string", format: "date-time", nullable: true },
          dailyGoalLessons: { type: "integer", minimum: 1, maximum: 10 },
          unlockedBadges: { type: "array", items: { type: "object", properties: { key: { type: "string" }, unlockedAt: { type: "string", format: "date-time" } } } },
          hintTokens: { type: "integer", minimum: 0, maximum: 20 },
          streakFreezes: { type: "integer", minimum: 0, maximum: 2 },
          unlockedPracticePacks: { type: "array", items: { type: "string" } },
          perks: { type: "object" },
          ownedCosmetics: { type: "array", items: { type: "string" } },
          equippedFrame: { type: "string", enum: ["none", "bronze", "silver", "gold", "emerald", "aurora", "obsidian"] },
          equippedBackground: { type: "string", enum: ["default", "paper", "forest", "dusk", "amber", "slate", "ocean"] },
          equippedAccentTheme: { type: "string", enum: ["forest", "dark_emerald", "midnight_indigo", "warm_paper", "ocean_slate", "amber_studio"] },
          equippedCertificateTheme: { type: "string", enum: ["classic", "emerald_foil", "midnight_gold", "minimal_ivory"] },
          profile: { $ref: "#/components/schemas/UserProfile" },
          transactions: { type: "array", items: { $ref: "#/components/schemas/SparkTransaction" } },
        },
      },
      ShopItem: {
        type: "object",
        properties: {
          id: { type: "string" },
          kind: { type: "string", enum: ["frame", "background", "accent_theme", "certificate_theme", "perk", "practice_pack"] },
          priceSparks: { type: "integer", minimum: 0 },
          labelKey: { type: "string" },
          owned: { type: "boolean" },
          equipped: { type: "boolean" },
          canAfford: { type: "boolean" },
          atCap: { type: "boolean" },
        },
      },
      LeaderboardEntry: {
        type: "object",
        description: "Faqat ommaviy xavfsiz maydonlar — email, parol va sarflanadigan balans hech qachon qaytarilmaydi.",
        properties: {
          rank: { type: "integer", minimum: 1 },
          name: { type: "string" },
          region: { type: "string" },
          sparksEarnedTotal: { type: "integer", minimum: 0 },
          equippedFrame: { type: "string" },
          equippedBackground: { type: "string" },
          avatarColor: { type: "string" },
          avatarIcon: { type: "string" },
          isCurrentUser: { type: "boolean" },
        },
      },
    },
  },
  paths: {
    "/api/health": {
      get: {
        summary: "Database health and transaction support status",
        responses: {
          200: { description: "Database connected" },
          503: { description: "Database disconnected" },
        },
      },
    },
    "/api/certificates/verify/{code}": {
      get: {
        summary: "Verify a public certificate code",
        parameters: [
          {
            name: "code",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: { description: "Valid certificate details" },
          404: { description: "Certificate not found" },
        },
      },
    },
    // AUTH
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Talaba hisobini yaratish",
        description: "Yangi foydalanuvchi har doim `student` roli bilan yaratiladi va tasdiqlash xati yuboriladi.",
        requestBody: { required: true, content: jsonContent({ $ref: "#/components/schemas/RegisterRequest" }) },
        responses: { 201: ok("Hisob yaratildi"), 400: errorResponse, 409: errorResponse, 503: errorResponse },
      },
    },
    "/auth/verify-email": {
      post: {
        tags: ["Auth"],
        summary: "Elektron pochtani tasdiqlash",
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["token"], properties: { token: { type: "string" } } }) },
        responses: { 200: ok("Tasdiqlandi"), 400: errorResponse },
      },
    },
    "/auth/resend-verification": {
      post: {
        tags: ["Auth"],
        summary: "Tasdiqlash xatini qayta yuborish",
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["email"], properties: { email: { type: "string", format: "email" } } }) },
        responses: { 200: ok("So‘rov qabul qilindi"), 400: errorResponse, 503: errorResponse },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Tizimga kirish",
        requestBody: { required: true, content: jsonContent({ $ref: "#/components/schemas/LoginRequest" }) },
        responses: { 200: ok("Kirish muvaffaqiyatli", { $ref: "#/components/schemas/AuthResponse" }), 401: errorResponse, 403: errorResponse },
      },
    },
    "/auth/refresh": {
      post: {
        tags: ["Auth"],
        summary: "Access tokenni yangilash",
        description: "HttpOnly refresh cookie asosida yangi access token qaytaradi.",
        responses: { 200: ok("Token yangilandi", { $ref: "#/components/schemas/AuthResponse" }), 401: errorResponse },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Tizimdan chiqish",
        responses: { 200: ok("Chiqildi") },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        security: bearerAuth,
        summary: "Joriy foydalanuvchi",
        responses: { 200: ok("Foydalanuvchi", { type: "object", properties: { user: { $ref: "#/components/schemas/User" } } }), 401: errorResponse },
      },
    },
    "/auth/profile": {
      patch: {
        tags: ["Auth"],
        security: bearerAuth,
        summary: "Profil ismi va sozlamalarini yangilash",
        requestBody: { required: true, content: jsonContent({
          type: "object",
          properties: {
            name: { type: "string", maxLength: 80 },
            profile: { $ref: "#/components/schemas/UserProfile" },
          },
        }) },
        responses: { 200: ok("Yangilandi", { type: "object", properties: { user: { $ref: "#/components/schemas/User" } } }), 400: errorResponse, 401: errorResponse },
      },
    },
    "/auth/password": {
      patch: {
        tags: ["Auth"],
        security: bearerAuth,
        summary: "Parolni o‘zgartirish",
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["currentPassword", "newPassword"], properties: { currentPassword: { type: "string" }, newPassword: { type: "string", minLength: 8 } } }) },
        responses: { 200: ok("Parol yangilandi"), 400: errorResponse, 401: errorResponse },
      },
    },
    "/auth/forgot-password": {
      post: {
        tags: ["Auth"],
        summary: "Parolni tiklash kodini so‘rash",
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["email"], properties: { email: { type: "string", format: "email" } } }) },
        responses: { 200: ok("So‘rov qabul qilindi"), 400: errorResponse, 503: errorResponse },
      },
    },
    "/auth/reset-password": {
      post: {
        tags: ["Auth"],
        summary: "Parolni kod orqali tiklash",
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["email", "code", "password"], properties: { email: { type: "string", format: "email" }, code: { type: "string" }, password: { type: "string", minLength: 8 } } }) },
        responses: { 200: ok("Parol tiklandi"), 400: errorResponse },
      },
    },
    // TELEGRAM
    "/auth/telegram/link-code": {
      post: {
        tags: ["Telegram"],
        security: bearerAuth,
        summary: "Telegram bog‘lash kodini yaratish",
        description: "Bir martalik, hashlangan va muddati cheklangan kod qaytaradi. Botda `/link <code>` buyrug‘ini yuboring.",
        responses: {
          201: ok("Kod yaratildi", {
            type: "object",
            properties: {
              code: { type: "string" },
              expiresAt: { type: "string", format: "date-time" },
              command: { type: "string" },
              botUsername: { type: "string", nullable: true },
            },
          }),
          401: errorResponse,
        },
      },
    },
    "/auth/telegram": {
      get: {
        tags: ["Telegram"],
        security: bearerAuth,
        summary: "Telegram bog‘lanish holati",
        responses: { 200: ok("Holat", { type: "object", properties: { linked: { type: "boolean" }, telegramUsername: { type: "string", nullable: true }, botUsername: { type: "string", nullable: true } } }), 401: errorResponse },
      },
      delete: {
        tags: ["Telegram"],
        security: bearerAuth,
        summary: "Telegram bog‘lanishini uzish",
        responses: { 200: ok("Uzildi"), 401: errorResponse },
      },
    },
    // COURSES
    "/courses": {
      get: {
        tags: ["Courses"],
        summary: "Kurslar katalogi",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "difficulty", in: "query", schema: { type: "string" } },
          { name: "sort", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: { 200: ok("Kurslar ro‘yxati") },
      },
      post: {
        tags: ["Courses"],
        security: bearerAuth,
        summary: "Kurs yaratish (teacher/admin)",
        requestBody: { content: { "multipart/form-data": { schema: { type: "object", properties: { title: { type: "string" }, description: { type: "string" }, category: { type: "string" }, difficulty: { type: "string" }, cover: { type: "string", format: "binary" } } } } } },
        responses: { 201: ok("Kurs yaratildi", { $ref: "#/components/schemas/Course" }), 400: errorResponse, 401: errorResponse, 403: errorResponse },
      },
    },
    "/courses/manage": {
      get: {
        tags: ["Courses"],
        security: bearerAuth,
        summary: "O‘qituvchi boshqaradigan kurslar",
        responses: { 200: ok("Kurslar"), 403: errorResponse },
      },
    },
    "/courses/manage/instructors": {
      get: {
        tags: ["Courses"],
        security: bearerAuth,
        summary: "O‘qituvchilar ro‘yxati (admin)",
        responses: { 200: ok("O‘qituvchilar"), 403: errorResponse },
      },
    },
    "/courses/{courseId}": {
      get: {
        tags: ["Courses"],
        summary: "Kurs tafsilotlari",
        parameters: [courseIdParam],
        responses: { 200: ok("Kurs", { $ref: "#/components/schemas/Course" }), 404: errorResponse },
      },
      put: {
        tags: ["Courses"],
        security: bearerAuth,
        summary: "Kursni to‘liq almashtirish",
        parameters: [courseIdParam],
        responses: { 200: ok("Yangilandi"), 403: errorResponse, 404: errorResponse },
      },
      patch: {
        tags: ["Courses"],
        security: bearerAuth,
        summary: "Kursni qisman yangilash",
        parameters: [courseIdParam],
        responses: { 200: ok("Yangilandi"), 403: errorResponse, 404: errorResponse },
      },
      delete: {
        tags: ["Courses"],
        security: bearerAuth,
        summary: "Kursni o‘chirish",
        parameters: [courseIdParam],
        responses: { 200: ok("O‘chirildi"), 403: errorResponse, 404: errorResponse },
      },
    },
    // ENROLLMENTS
    "/enrollments/my": {
      get: {
        tags: ["Enrollments"],
        security: bearerAuth,
        summary: "Talabaning kurslari",
        responses: { 200: ok("Yozilishlar"), 403: errorResponse },
      },
    },
    "/enrollments/dashboard": {
      get: {
        tags: ["Enrollments"],
        security: bearerAuth,
        summary: "Talaba dashboardi",
        responses: { 200: ok("Dashboard ma’lumotlari"), 403: errorResponse },
      },
    },
    "/enrollments/{courseId}/status": {
      get: {
        tags: ["Enrollments"],
        security: bearerAuth,
        summary: "Kursga yozilish holati",
        parameters: [courseIdParam],
        responses: { 200: ok("Holat"), 404: errorResponse },
      },
    },
    "/enrollments/{courseId}": {
      post: {
        tags: ["Enrollments"],
        security: bearerAuth,
        summary: "Kursga yozilish",
        parameters: [courseIdParam],
        responses: { 201: ok("Yozildi", { $ref: "#/components/schemas/Enrollment" }), 409: errorResponse },
      },
      delete: {
        tags: ["Enrollments"],
        security: bearerAuth,
        summary: "Kursdan chiqish",
        parameters: [courseIdParam],
        responses: { 200: ok("Chiqildi"), 404: errorResponse },
      },
    },
    "/enrollments/{courseId}/lessons/{lessonId}": {
      patch: {
        tags: ["Enrollments"],
        security: bearerAuth,
        summary: "Dars tugallanishini belgilash",
        parameters: [courseIdParam, lessonIdParam],
        requestBody: { content: jsonContent({ type: "object", properties: { completed: { type: "boolean" } } }) },
        responses: { 200: ok("Yangilandi", { $ref: "#/components/schemas/Enrollment" }) },
      },
    },
    // LEARNING
    "/learning/courses/{courseId}/reviews": {
      get: {
        tags: ["Learning"],
        summary: "Kurs sharhlari",
        parameters: [courseIdParam],
        responses: { 200: ok("Sharhlar", { type: "array", items: { $ref: "#/components/schemas/CourseReview" } }) },
      },
      post: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Sharh qoldirish (student)",
        parameters: [courseIdParam],
        requestBody: { content: jsonContent({ type: "object", required: ["rating"], properties: { rating: { type: "integer", minimum: 1, maximum: 5 }, comment: { type: "string" } } }) },
        responses: { 200: ok("Saqlandi", { $ref: "#/components/schemas/CourseReview" }), 403: errorResponse },
      },
    },
    "/learning/courses/{courseId}/reviews/mine": {
      delete: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "O‘z sharhini o‘chirish",
        parameters: [courseIdParam],
        responses: { 200: ok("O‘chirildi") },
      },
    },
    "/learning/courses/{courseId}/lessons/{lessonId}": {
      patch: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Darsni tahrirlash (teacher/admin)",
        parameters: [courseIdParam, lessonIdParam],
        responses: { 200: ok("Yangilandi") },
      },
    },
    "/learning/courses/{courseId}/quizzes": {
      get: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Talaba uchun quizlar",
        parameters: [courseIdParam],
        responses: { 200: ok("Quizlar", { type: "array", items: { $ref: "#/components/schemas/Quiz" } }) },
      },
      post: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Quiz yaratish (teacher/admin)",
        parameters: [courseIdParam],
        responses: { 201: ok("Yaratildi", { $ref: "#/components/schemas/Quiz" }) },
      },
    },
    "/learning/courses/{courseId}/quizzes/manage": {
      get: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Boshqariladigan quizlar",
        parameters: [courseIdParam],
        responses: { 200: ok("Quizlar") },
      },
    },
    "/learning/courses/{courseId}/quizzes/{quizId}": {
      get: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Talaba quizi",
        parameters: [courseIdParam, quizIdParam],
        responses: { 200: ok("Quiz", { $ref: "#/components/schemas/Quiz" }) },
      },
      patch: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Quizni yangilash (teacher/admin)",
        parameters: [courseIdParam, quizIdParam],
        responses: { 200: ok("Yangilandi") },
      },
      delete: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Quizni o‘chirish (teacher/admin)",
        parameters: [courseIdParam, quizIdParam],
        responses: { 200: ok("O‘chirildi") },
      },
    },
    "/learning/courses/{courseId}/quizzes/{quizId}/start": {
      post: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Quiz urinishini boshlash",
        parameters: [courseIdParam, quizIdParam],
        responses: { 201: ok("Urinish boshlandi", { $ref: "#/components/schemas/QuizAttempt" }), 409: errorResponse },
      },
    },
    "/learning/courses/{courseId}/quizzes/{quizId}/attempts": {
      post: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Quiz javoblarini yuborish",
        parameters: [courseIdParam, quizIdParam],
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["answers"], properties: { answers: { type: "array", items: {} } } }) },
        responses: { 201: ok("Topshirildi", { $ref: "#/components/schemas/QuizAttempt" }), 409: errorResponse, 410: errorResponse },
      },
    },
    "/learning/courses/{courseId}/quiz-analytics": {
      get: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Quiz analitikasi (teacher/admin)",
        parameters: [courseIdParam],
        responses: { 200: ok("Hisobot") },
      },
    },
    "/learning/courses/{courseId}/announcements": {
      get: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Kurs e’lonlari (student)",
        parameters: [courseIdParam],
        responses: { 200: ok("E’lonlar", { type: "array", items: { $ref: "#/components/schemas/Announcement" } }) },
      },
      post: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "E’lon yaratish (teacher/admin)",
        parameters: [courseIdParam],
        requestBody: { content: jsonContent({ type: "object", required: ["title", "message"], properties: { title: { type: "string" }, message: { type: "string" }, pinned: { type: "boolean" } } }) },
        responses: { 201: ok("Yaratildi", { $ref: "#/components/schemas/Announcement" }) },
      },
    },
    "/learning/courses/{courseId}/announcements/manage": {
      get: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "E’lonlarni boshqarish",
        parameters: [courseIdParam],
        responses: { 200: ok("E’lonlar") },
      },
    },
    "/learning/courses/{courseId}/announcements/{announcementId}": {
      patch: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "E’lonni yangilash",
        parameters: [courseIdParam, announcementIdParam],
        responses: { 200: ok("Yangilandi") },
      },
      delete: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "E’lonni o‘chirish",
        parameters: [courseIdParam, announcementIdParam],
        responses: { 200: ok("O‘chirildi") },
      },
    },
    "/learning/courses/{courseId}/lessons/{lessonId}/discussions": {
      get: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Dars muloqoti",
        parameters: [courseIdParam, lessonIdParam],
        responses: { 200: ok("Muloqotlar", { type: "array", items: { $ref: "#/components/schemas/Discussion" } }) },
      },
      post: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Muloqot xabari yozish yoki javob berish",
        parameters: [courseIdParam, lessonIdParam],
        requestBody: { content: jsonContent({ type: "object", required: ["body"], properties: { body: { type: "string", maxLength: 3000 }, parent: { type: "string", nullable: true } } }) },
        responses: { 201: ok("Yaratildi", { $ref: "#/components/schemas/Discussion" }) },
      },
    },
    "/learning/courses/{courseId}/discussions/{discussionId}": {
      delete: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Muloqot xabarini o‘chirish (teacher/admin)",
        parameters: [courseIdParam, discussionIdParam],
        responses: { 200: ok("O‘chirildi") },
      },
    },
    "/learning/courses/{courseId}/notes": {
      get: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Talaba qaydlari",
        parameters: [courseIdParam],
        responses: { 200: ok("Qaydlar", { type: "array", items: { $ref: "#/components/schemas/LessonNote" } }) },
      },
    },
    "/learning/courses/{courseId}/lessons/{lessonId}/notes": {
      post: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Qayd yaratish",
        parameters: [courseIdParam, lessonIdParam],
        requestBody: { content: jsonContent({ type: "object", required: ["body"], properties: { body: { type: "string" } } }) },
        responses: { 201: ok("Yaratildi", { $ref: "#/components/schemas/LessonNote" }) },
      },
    },
    "/learning/courses/{courseId}/lessons/{lessonId}/notes/{noteId}": {
      patch: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Qaydni yangilash",
        parameters: [courseIdParam, lessonIdParam, noteIdParam],
        responses: { 200: ok("Yangilandi") },
      },
    },
    "/learning/courses/{courseId}/notes/{noteId}": {
      delete: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Qaydni o‘chirish",
        parameters: [courseIdParam, noteIdParam],
        responses: { 200: ok("O‘chirildi") },
      },
    },
    "/learning/courses/{courseId}/lessons/{lessonId}/bookmark": {
      post: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Xatcho‘pni almashtirish",
        parameters: [courseIdParam, lessonIdParam],
        responses: { 200: ok("Holat", { type: "object", properties: { bookmarked: { type: "boolean" } } }) },
      },
    },
    "/learning/bookmarks": {
      get: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Talaba xatcho‘plari",
        responses: { 200: ok("Xatcho‘plar", { type: "array", items: { $ref: "#/components/schemas/LessonBookmark" } }) },
      },
    },
    // TEACHER
    "/teacher/dashboard": {
      get: {
        tags: ["Teacher"],
        security: bearerAuth,
        summary: "O‘qituvchi dashboard statistikasi",
        responses: { 200: ok("Statistika"), 403: errorResponse },
      },
    },
    "/teacher/courses": {
      get: {
        tags: ["Teacher"],
        security: bearerAuth,
        summary: "O‘qituvchi kurslari",
        responses: { 200: ok("Kurslar"), 403: errorResponse },
      },
    },
    "/teacher/students": {
      get: {
        tags: ["Teacher"],
        security: bearerAuth,
        summary: "Talabalar ro‘yxati (sahifalangan va filtrlangan)",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "courseId", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: { 200: ok("Talabalar"), 403: errorResponse },
      },
    },
    "/teacher/students/{studentId}": {
      get: {
        tags: ["Teacher"],
        security: bearerAuth,
        summary: "Talaba tafsilotlari",
        parameters: [idParam("studentId")],
        responses: { 200: ok("Talaba"), 403: errorResponse, 404: errorResponse },
      },
    },
    "/teacher/analytics": {
      get: {
        tags: ["Teacher"],
        security: bearerAuth,
        summary: "O‘qituvchi analitikasi",
        responses: { 200: ok("Analitika"), 403: errorResponse },
      },
    },
    // ADMIN
    "/admin/dashboard": {
      get: {
        tags: ["Admin"],
        security: bearerAuth,
        summary: "Admin dashboard",
        responses: { 200: ok("Statistika"), 403: errorResponse },
      },
    },
    "/admin/users": {
      get: {
        tags: ["Admin"],
        security: bearerAuth,
        summary: "Foydalanuvchilar ro‘yxati",
        parameters: [
          { name: "role", in: "query", schema: { type: "string" } },
          { name: "search", in: "query", schema: { type: "string" } },
        ],
        responses: { 200: ok("Foydalanuvchilar"), 403: errorResponse },
      },
    },
    "/admin/teachers": {
      get: {
        tags: ["Admin"],
        security: bearerAuth,
        summary: "O‘qituvchilar ro‘yxati",
        responses: { 200: ok("O‘qituvchilar"), 403: errorResponse },
      },
    },
    "/admin/courses": {
      get: {
        tags: ["Admin"],
        security: bearerAuth,
        summary: "Barcha kurslar",
        responses: { 200: ok("Kurslar"), 403: errorResponse },
      },
    },
    "/admin/users/{userId}/role": {
      patch: {
        tags: ["Admin"],
        security: bearerAuth,
        summary: "Foydalanuvchi rolini o‘zgartirish",
        parameters: [idParam("userId")],
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["role"], properties: { role: { type: "string", enum: ["student", "teacher", "admin"] } } }) },
        responses: { 200: ok("Yangilandi"), 403: errorResponse, 404: errorResponse },
      },
    },
    "/admin/courses/{courseId}/status": {
      patch: {
        tags: ["Admin"],
        security: bearerAuth,
        summary: "Kurs holatini o‘zgartirish",
        parameters: [courseIdParam],
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["status"], properties: { status: { type: "string", enum: ["draft", "published"] } } }) },
        responses: { 200: ok("Yangilandi"), 403: errorResponse },
      },
    },
    // REWARDS / STORE / LEADERBOARD
    "/rewards/summary": {
      get: {
        tags: ["Rewards"],
        security: bearerAuth,
        summary: "Uchqun balansi, seriya, hudud, imtiyozlar, jihozlar va so‘nggi tranzaksiyalar",
        responses: { 200: ok("Hamyon xulosasi", { $ref: "#/components/schemas/RewardsSummary" }), 401: errorResponse, 404: errorResponse },
      },
    },
    "/store/items": {
      get: {
        tags: ["Shop"],
        summary: "Server katalogi (kind bo‘yicha guruhlangan); kirgan foydalanuvchi uchun egalik holati bilan",
        responses: { 200: ok("Mahsulotlar ro‘yxati", { type: "object", properties: { items: { type: "array", items: { $ref: "#/components/schemas/ShopItem" } }, sparksBalance: { type: "integer", nullable: true } } }) },
      },
    },
    "/store/purchase": {
      post: {
        tags: ["Shop"],
        security: bearerAuth,
        summary: "Uchqun bilan mahsulot sotib olish (atomik shartli yangilanish)",
        description: "Sarflangan Uchqunlar umrboqiy topilgan jami summani kamaytirmaydi, shuning uchun reyting o‘rni tushmaydi. Sarflanadigan imtiyozlarda maksimal chegara tekshiriladi (hint 20, muzlatish 2).",
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["itemId"], properties: { itemId: { type: "string" }, kind: { type: "string" } } }) },
        responses: { 201: ok("Sotib olindi", { $ref: "#/components/schemas/RewardsSummary" }), 400: errorResponse, 401: errorResponse, 404: errorResponse, 409: errorResponse },
      },
    },
    "/store/equip": {
      patch: {
        tags: ["Shop"],
        security: bearerAuth,
        summary: "Sotib olingan ramka/fon/mavzuni jihozlash yoki standartga qaytarish",
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["kind", "itemId"], properties: { kind: { type: "string", enum: ["frame", "background", "accent_theme", "certificate_theme"] }, itemId: { type: "string" } } }) },
        responses: { 200: ok("Jihozlandi", { $ref: "#/components/schemas/RewardsSummary" }), 400: errorResponse, 401: errorResponse, 403: errorResponse, 404: errorResponse },
      },
    },
    "/store/practice-packs/{packId}": {
      get: {
        tags: ["Shop"],
        security: bearerAuth,
        summary: "Ochilgan praktika to‘plami mazmuni (qulflangan bo‘lsa 403)",
        parameters: [{ name: "packId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: ok("To‘plam mazmuni"), 401: errorResponse, 403: errorResponse, 404: errorResponse },
      },
    },
    "/learning/courses/{courseId}/quizzes/{quizId}/hint": {
      post: {
        tags: ["Learning"],
        security: bearerAuth,
        summary: "Faol urinishda 1 hint token sarflab xavfsiz yordam olish (javobni ochmaydi, takroriy so‘rov to‘lov olmaydi)",
        parameters: [courseIdParam, quizIdParam],
        requestBody: { required: true, content: jsonContent({ type: "object", required: ["questionId"], properties: { questionId: { type: "string" } } }) },
        responses: { 200: ok("Yordam", { type: "object", properties: { hint: { type: "string" }, alreadyUsed: { type: "boolean" }, hintTokens: { type: "integer" } } }), 400: errorResponse, 401: errorResponse, 403: errorResponse, 404: errorResponse, 409: errorResponse },
      },
    },
    "/leaderboard": {
      get: {
        tags: ["Leaderboard"],
        summary: "Umrboqiy topilgan Uchqunlar bo‘yicha reyting (faqat ommaviy xavfsiz maydonlar)",
        parameters: [
          { name: "region", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 50 } },
        ],
        responses: { 200: ok("Reyting", { type: "object", properties: { leaders: { type: "array", items: { $ref: "#/components/schemas/LeaderboardEntry" } }, pagination: { type: "object" }, regions: { type: "array", items: { type: "string" } }, currentUserRank: { type: "integer", nullable: true } } }) },
      },
    },
  },
};

export default openApiSpec;
