// Authoritative server-side Rewards Store catalog.
// ONLY items bought with Sparks earned through learning — no real-money
// prices, no pets, no mascots. All core courses/lessons/quizzes stay free;
// practice packs below are optional bonus drills unlocked with Sparks.

export const DEFAULT_FRAME = "none";
export const DEFAULT_BACKGROUND = "default";
export const DEFAULT_ACCENT_THEME = "forest";
export const DEFAULT_CERTIFICATE_THEME = "classic";
export const MAX_HINT_TOKENS = 20;
export const MAX_STREAK_FREEZES = 2;

export const REWARDS_ITEMS = Object.freeze([
  // Profile frames
  Object.freeze({ id: "bronze", kind: "frame", priceSparks: 10, labelKey: "home.frame.bronze" }),
  Object.freeze({ id: "silver", kind: "frame", priceSparks: 25, labelKey: "home.frame.silver" }),
  Object.freeze({ id: "gold", kind: "frame", priceSparks: 50, labelKey: "home.frame.gold" }),
  Object.freeze({ id: "emerald", kind: "frame", priceSparks: 100, labelKey: "home.frame.emerald" }),
  Object.freeze({ id: "aurora", kind: "frame", priceSparks: 150, labelKey: "home.frame.aurora" }),
  Object.freeze({ id: "obsidian", kind: "frame", priceSparks: 200, labelKey: "home.frame.obsidian" }),
  // Profile backgrounds
  Object.freeze({ id: "paper", kind: "background", priceSparks: 10, labelKey: "home.background.paper" }),
  Object.freeze({ id: "forest", kind: "background", priceSparks: 20, labelKey: "home.background.forest" }),
  Object.freeze({ id: "dusk", kind: "background", priceSparks: 30, labelKey: "home.background.dusk" }),
  Object.freeze({ id: "amber", kind: "background", priceSparks: 40, labelKey: "home.background.amber" }),
  Object.freeze({ id: "slate", kind: "background", priceSparks: 50, labelKey: "home.background.slate" }),
  Object.freeze({ id: "ocean", kind: "background", priceSparks: 60, labelKey: "home.background.ocean" }),
  // App accent themes (forest is the free default)
  Object.freeze({ id: "forest", kind: "accent_theme", priceSparks: 0, labelKey: "store.accent.forest" }),
  Object.freeze({ id: "dark_emerald", kind: "accent_theme", priceSparks: 80, labelKey: "store.accent.dark_emerald" }),
  Object.freeze({ id: "midnight_indigo", kind: "accent_theme", priceSparks: 80, labelKey: "store.accent.midnight_indigo" }),
  Object.freeze({ id: "warm_paper", kind: "accent_theme", priceSparks: 60, labelKey: "store.accent.warm_paper" }),
  Object.freeze({ id: "ocean_slate", kind: "accent_theme", priceSparks: 80, labelKey: "store.accent.ocean_slate" }),
  Object.freeze({ id: "amber_studio", kind: "accent_theme", priceSparks: 100, labelKey: "store.accent.amber_studio" }),
  // Certificate themes (classic is the free default)
  Object.freeze({ id: "classic", kind: "certificate_theme", priceSparks: 0, labelKey: "store.certificate.classic" }),
  Object.freeze({ id: "emerald_foil", kind: "certificate_theme", priceSparks: 120, labelKey: "store.certificate.emerald_foil" }),
  Object.freeze({ id: "midnight_gold", kind: "certificate_theme", priceSparks: 150, labelKey: "store.certificate.midnight_gold" }),
  Object.freeze({ id: "minimal_ivory", kind: "certificate_theme", priceSparks: 90, labelKey: "store.certificate.minimal_ivory" }),
  // Consumable perks
  Object.freeze({ id: "hint_token", kind: "perk", priceSparks: 15, labelKey: "store.perk.hint_token" }),
  Object.freeze({ id: "streak_freeze", kind: "perk", priceSparks: 40, labelKey: "store.perk.streak_freeze" }),
  // Extra practice packs (bonus drills; core courses stay free)
  Object.freeze({ id: "chess_endgames_pack", kind: "practice_pack", priceSparks: 60, labelKey: "store.pack.chess_endgames_pack" }),
  Object.freeze({ id: "js_debug_pack", kind: "practice_pack", priceSparks: 60, labelKey: "store.pack.js_debug_pack" }),
  Object.freeze({ id: "english_idioms_pack", kind: "practice_pack", priceSparks: 50, labelKey: "store.pack.english_idioms_pack" }),
  Object.freeze({ id: "math_speed_pack", kind: "practice_pack", priceSparks: 50, labelKey: "store.pack.math_speed_pack" }),
]);

export const FRAME_IDS = Object.freeze(
  REWARDS_ITEMS.filter((item) => item.kind === "frame").map((item) => item.id),
);
export const BACKGROUND_IDS = Object.freeze(
  REWARDS_ITEMS.filter((item) => item.kind === "background").map((item) => item.id),
);
export const ACCENT_THEME_IDS = Object.freeze(
  REWARDS_ITEMS.filter((item) => item.kind === "accent_theme").map((item) => item.id),
);
export const CERTIFICATE_THEME_IDS = Object.freeze(
  REWARDS_ITEMS.filter((item) => item.kind === "certificate_theme").map((item) => item.id),
);
export const PRACTICE_PACK_IDS = Object.freeze(
  REWARDS_ITEMS.filter((item) => item.kind === "practice_pack").map((item) => item.id),
);
export const EQUIPPABLE_FRAMES = Object.freeze([DEFAULT_FRAME, ...FRAME_IDS]);
export const EQUIPPABLE_BACKGROUNDS = Object.freeze([DEFAULT_BACKGROUND, ...BACKGROUND_IDS]);
export const EQUIPPABLE_ACCENT_THEMES = Object.freeze([...ACCENT_THEME_IDS]);
export const EQUIPPABLE_CERTIFICATE_THEMES = Object.freeze([...CERTIFICATE_THEME_IDS]);

const itemsById = new Map();
for (const item of REWARDS_ITEMS) itemsById.set(`${item.kind}:${item.id}`, item);

export function getRewardsItem(kind, itemId) {
  if (typeof itemId !== "string") return null;
  if (kind) return itemsById.get(`${kind}:${itemId}`) || null;
  return REWARDS_ITEMS.find((item) => item.id === itemId) || null;
}

// Server-stored bonus practice content, served only after unlock.
export const PRACTICE_PACKS = Object.freeze({
  chess_endgames_pack: Object.freeze({
    id: "chess_endgames_pack",
    titleKey: "store.pack.chess_endgames_pack",
    questions: Object.freeze([
      Object.freeze({
        id: "q1",
        prompt: "Oxirgi qatordagi motda shoh qaysi burchakda turladi?",
        options: Object.freeze(["burchakda", "markazda", "chekkada"]),
        answerIndex: 0,
        explanation: "Back-rank motda shoh o‘z piyodalari ortida burchakda qoladi.",
      }),
      Object.freeze({
        id: "q2",
        prompt: "Yakka shohga qarshi farzin va shoh bilan mot uchun farzin odatda qaysi kvadratga yetkazadi?",
        options: Object.freeze(["markaziy kvadrat", "dushman shohi yonidagi kvadrat", "o‘z shohi orti"]),
        answerIndex: 1,
        explanation: "Farzinni dushman shohiga yaqin kvadratga qo‘yib, uni siqib borasiz.",
      }),
      Object.freeze({
        id: "q3",
        prompt: "Piyoda tugallanishidan oldin qanday ustunlik eng xavfsiz hisoblanadi?",
        options: Object.freeze(["1 piyoda ustunligi", "sifat ustunligi", "farzin ustunligi"]),
        answerIndex: 2,
        explanation: "Farzin ustunligi yakka o‘yinda eng hal qiluvchi ustunlikdir.",
      }),
    ]),
  }),
  js_debug_pack: Object.freeze({
    id: "js_debug_pack",
    titleKey: "store.pack.js_debug_pack",
    questions: Object.freeze([
      Object.freeze({
        id: "q1",
        prompt: "`console.log(typeof null)` JavaScriptda nimani chiqaradi?",
        options: Object.freeze(["\"object\"", "\"null\"", "\"undefined\""]),
        answerIndex: 0,
        explanation: "Bu tarixiy xato: typeof null — \"object\".",
      }),
      Object.freeze({
        id: "q2",
        prompt: "`[1,2,3].map(x => x * 2)` natijasi nima?",
        options: Object.freeze(["[1,2,3]", "[2,4,6]", "undefined"]),
        answerIndex: 1,
        explanation: "map har bir elementga funksiyani qo‘llab, yangi massiv qaytaradi.",
      }),
      Object.freeze({
        id: "q3",
        prompt: "Qaysi biri qat’iy tenglik operatori?",
        options: Object.freeze(["==", "=", "==="]),
        answerIndex: 2,
        explanation: "=== tur va qiymatni birga tekshiradi, majburiy o‘zgartirishsiz.",
      }),
    ]),
  }),
  english_idioms_pack: Object.freeze({
    id: "english_idioms_pack",
    titleKey: "store.pack.english_idioms_pack",
    questions: Object.freeze([
      Object.freeze({
        id: "q1",
        prompt: "“Break the ice” idiomasi nimani anglatadi?",
        options: Object.freeze(["Muzni sindirish", "Muloqotni boshlash", "Janjal boshlash"]),
        answerIndex: 1,
        explanation: "“Break the ice” — suhbatdagi noqulaylikni yo‘qotib, muloqotni boshlash.",
      }),
      Object.freeze({
        id: "q2",
        prompt: "“Piece of cake” qanday ma’noda ishlatiladi?",
        options: Object.freeze(["Juda oson", "Juda qiyin", "Mazali taom"]),
        answerIndex: 0,
        explanation: "“It’s a piece of cake” — bu juda oson degani.",
      }),
      Object.freeze({
        id: "q3",
        prompt: "“Under the weather” kimga nisbatan aytiladi?",
        options: Object.freeze(["Jazirama issiqda", "Kasallanganda", "Sayohatda"]),
        answerIndex: 1,
        explanation: "O‘zini yomon his qilayotgan, kasallanganga nisbatan aytiladi.",
      }),
    ]),
  }),
  math_speed_pack: Object.freeze({
    id: "math_speed_pack",
    titleKey: "store.pack.math_speed_pack",
    questions: Object.freeze([
      Object.freeze({
        id: "q1",
        prompt: "17 × 6 = ?",
        options: Object.freeze(["92", "102", "112"]),
        answerIndex: 1,
        explanation: "17 × 6 = 102.",
      }),
      Object.freeze({
        id: "q2",
        prompt: "144 ning kvadrat ildizi nechiga teng?",
        options: Object.freeze(["11", "12", "14"]),
        answerIndex: 1,
        explanation: "12 × 12 = 144, shuning uchun ildiz 12.",
      }),
      Object.freeze({
        id: "q3",
        prompt: "2/5 sonining foizdagi ko‘rinishi qanday?",
        options: Object.freeze(["60%", "25%", "40%"]),
        answerIndex: 2,
        explanation: "2 ÷ 5 = 0,4 = 40%.",
      }),
    ]),
  }),
});

const PACK_TRANSLATIONS = Object.freeze({
  chess_endgames_pack: {
    q1: {
      en: { prompt: "In a back-rank mate, where is the king trapped?", options: ["in the corner/back rank", "in the center", "on the flank"], explanation: "In a back-rank mate, the king is trapped behind its own pawns." },
      ru: { prompt: "Где оказывается заперт король при мате по последней горизонтали?", options: ["в углу/на последней линии", "в центре", "на фланге"], explanation: "При мате по последней горизонтали король заперт за собственными пешками." },
      uz: { prompt: "Oxirgi qatordagi motda shoh qayerda qolib ketadi?", options: ["burchakda", "markazda", "chekkada"], explanation: "Back-rank motda shoh o‘z piyodalari ortida burchakda qoladi." },
    },
    q2: {
      en: { prompt: "With queen and king vs. lone king, where does the queen usually box the enemy king?", options: ["a central square", "a knight's jump / adjacent square", "behind your own king"], explanation: "Place the queen a knight's move or close to the enemy king to restrict its squares." },
      ru: { prompt: "В эндшпиле ферзь и король против одинокого короля куда обычно ставят ферзя?", options: ["на центральное поле", "рядом с вражеским королём", "за своего короля"], explanation: "Ставьте ферзя рядом с вражеским королём, чтобы постепенно отрезать ему поля." },
      uz: { prompt: "Yakka shohga qarshi farzin va shoh bilan mot uchun farzin odatda qaysi kvadratga yetkaziladi?", options: ["markaziy kvadrat", "dushman shohi yonidagi kvadrat", "o‘z shohi orti"], explanation: "Farzinni dushman shohiga yaqin kvadratga qo‘yib, uni siqib borasiz." },
    },
    q3: {
      en: { prompt: "Before pawn promotion, which advantage is the most decisive in an endgame?", options: ["1-pawn advantage", "exchange advantage", "queen advantage"], explanation: "A queen advantage is the most decisive material edge in an endgame." },
      ru: { prompt: "Какое преимущество считается наиболее решающим в эндшпиле?", options: ["преимущество в 1 пешку", "преимущество качества", "преимущество ферзя"], explanation: "Преимущество ферзя — самое решающее материальное преимущество." },
      uz: { prompt: "Piyoda tugallanishidan oldin qanday ustunlik eng xavfsiz hisoblanadi?", options: ["1 piyoda ustunligi", "sifat ustunligi", "farzin ustunligi"], explanation: "Farzin ustunligi yakka o‘yinda eng hal qiluvchi ustunlikdir." },
    },
  },
  js_debug_pack: {
    q1: {
      en: { prompt: "What does `console.log(typeof null)` output in JavaScript?", options: ["\"object\"", "\"null\"", "\"undefined\""], explanation: "This is a historical JavaScript quirk: typeof null === \"object\"." },
      ru: { prompt: "Что выведет `console.log(typeof null)` в JavaScript?", options: ["\"object\"", "\"null\"", "\"undefined\""], explanation: "Это историческая особенность JS: typeof null возвращает \"object\"." },
      uz: { prompt: "`console.log(typeof null)` JavaScriptda nimani chiqaradi?", options: ["\"object\"", "\"null\"", "\"undefined\""], explanation: "Bu tarixiy xato: typeof null — \"object\"." },
    },
    q2: {
      en: { prompt: "What is the result of `[1,2,3].map(x => x * 2)`?", options: ["[1,2,3]", "[2,4,6]", "undefined"], explanation: "map applies the function to each element and returns a new array." },
      ru: { prompt: "Каков результат `[1,2,3].map(x => x * 2)`?", options: ["[1,2,3]", "[2,4,6]", "undefined"], explanation: "map применяет функцию к каждому элементу и возвращает новый массив." },
      uz: { prompt: "`[1,2,3].map(x => x * 2)` natijasi nima?", options: ["[1,2,3]", "[2,4,6]", "undefined"], explanation: "map har bir elementga funksiyani qo‘llab, yangi massiv qaytaradi." },
    },
    q3: {
      en: { prompt: "Which operator checks strict equality in JavaScript?", options: ["==", "=", "==="], explanation: "=== compares both type and value without type coercion." },
      ru: { prompt: "Какой оператор проверяет строгое равенство в JavaScript?", options: ["==", "=", "==="], explanation: "=== сравнивает и тип, и значение без приведения типов." },
      uz: { prompt: "Qaysi biri qat’iy tenglik operatori?", options: ["==", "=", "==="], explanation: "=== tur va qiymatni birga tekshiradi, majburiy o‘zgartirishsiz." },
    },
  },
  english_idioms_pack: {
    q1: {
      en: { prompt: "What does the idiom “Break the ice” mean?", options: ["Smash actual ice", "Start a friendly conversation", "Start an argument"], explanation: "“Break the ice” means to ease tension and start a conversation." },
      ru: { prompt: "Что означает идиома “Break the ice”?", options: ["Разбить лёд", "Начать дружеский разговор", "Начать спор"], explanation: "“Break the ice” означает разрядить обстановку и начать общение." },
      uz: { prompt: "“Break the ice” idiomasi nimani anglatadi?", options: ["Muzni sindirish", "Muloqotni boshlash", "Janjal boshlash"], explanation: "“Break the ice” — suhbatdagi noqulaylikni yo‘qotib, muloqotni boshlash." },
    },
    q2: {
      en: { prompt: "What does “Piece of cake” mean?", options: ["Very easy", "Very difficult", "A tasty dessert"], explanation: "“It’s a piece of cake” means something is very easy to do." },
      ru: { prompt: "Что означает выражение “Piece of cake”?", options: ["Очень легко", "Очень трудно", "Вкусный десерт"], explanation: "“It’s a piece of cake” означает «проще простого»." },
      uz: { prompt: "“Piece of cake” qanday ma’noda ishlatiladi?", options: ["Juda oson", "Juda qiyin", "Mazali taom"], explanation: "“It’s a piece of cake” — bu juda oson degani." },
    },
    q3: {
      en: { prompt: "When someone is “Under the weather”, how do they feel?", options: ["Too hot", "Slightly sick or unwell", "Traveling"], explanation: "“Under the weather” means feeling slightly ill or unwell." },
      ru: { prompt: "Когда говорят, что человек “Under the weather”, как он себя чувствует?", options: ["Ему жарко", "Он приболел", "Он в поездке"], explanation: "“Under the weather” означает лёгкое недомогание." },
      uz: { prompt: "“Under the weather” kimga nisbatan aytiladi?", options: ["Jazirama issiqda", "Kasallanganda", "Sayohatda"], explanation: "O‘zini yomon his qilayotgan, kasallanganga nisbatan aytiladi." },
    },
  },
  math_speed_pack: {
    q1: {
      en: { prompt: "17 × 6 = ?", options: ["92", "102", "112"], explanation: "17 × 6 = 102." },
      ru: { prompt: "17 × 6 = ?", options: ["92", "102", "112"], explanation: "17 × 6 = 102." },
      uz: { prompt: "17 × 6 = ?", options: ["92", "102", "112"], explanation: "17 × 6 = 102." },
    },
    q2: {
      en: { prompt: "What is the square root of 144?", options: ["11", "12", "14"], explanation: "12 × 12 = 144, so the square root is 12." },
      ru: { prompt: "Чему равен квадратный корень из 144?", options: ["11", "12", "14"], explanation: "12 × 12 = 144, поэтому корень равен 12." },
      uz: { prompt: "144 ning kvadrat ildizi nechiga teng?", options: ["11", "12", "14"], explanation: "12 × 12 = 144, shuning uchun ildiz 12." },
    },
    q3: {
      en: { prompt: "What is 2/5 expressed as a percentage?", options: ["60%", "25%", "40%"], explanation: "2 ÷ 5 = 0.4 = 40%." },
      ru: { prompt: "Сколько процентов составляет 2/5?", options: ["60%", "25%", "40%"], explanation: "2 ÷ 5 = 0,4 = 40%." },
      uz: { prompt: "2/5 sonining foizdagi ko‘rinishi qanday?", options: ["60%", "25%", "40%"], explanation: "2 ÷ 5 = 0,4 = 40%." },
    },
  },
});

export function getPracticePack(packId, lang = "en") {
  const base = typeof packId === "string" ? PRACTICE_PACKS[packId] || null : null;
  if (!base) return null;
  const safeLang = ["en", "uz", "ru"].includes(lang) ? lang : "en";
  const packLoc = PACK_TRANSLATIONS[base.id];
  if (!packLoc) return base;
  return {
    ...base,
    questions: base.questions.map((q) => {
      const qLoc = packLoc[q.id]?.[safeLang] || packLoc[q.id]?.en;
      return qLoc ? { ...q, ...qLoc } : q;
    }),
  };
}
