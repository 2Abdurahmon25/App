export const AVATAR_COLORS = ["forest", "ocean", "violet", "amber", "rose", "slate"];
export const AVATAR_ICONS = ["", "🎓", "📚", "♟️", "💡", "🚀", "🌱", "🎨", "🏆"];
export const PROFILE_THEMES = ["light", "dark"];
export const PROFILE_LANGUAGES = ["uz", "ru", "en"];
export const MAX_BIO_LENGTH = 240;
export const MAX_REGION_LENGTH = 60;
export const MIN_DAILY_GOAL_LESSONS = 1;
export const MAX_DAILY_GOAL_LESSONS = 10;

export const MAX_AVATAR_URL_LENGTH = 280_000;
const SAFE_AVATAR_DATA_URL = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

export const DEFAULT_PROFILE = Object.freeze({
  avatarColor: "forest",
  avatarIcon: "",
  avatarUrl: "",
  bio: "",
  theme: "light",
  language: "uz",
});

const allowedFields = new Set([
  "avatarColor",
  "avatarIcon",
  "avatarUrl",
  "bio",
  "theme",
  "language",
]);

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function sanitizeProfile(profile) {
  const source = isPlainObject(profile) ? profile : {};
  const bio = typeof source.bio === "string" ? source.bio.trim() : "";

  return {
    avatarColor: AVATAR_COLORS.includes(source.avatarColor)
      ? source.avatarColor
      : DEFAULT_PROFILE.avatarColor,
    avatarIcon: AVATAR_ICONS.includes(source.avatarIcon)
      ? source.avatarIcon
      : DEFAULT_PROFILE.avatarIcon,
    avatarUrl:
      typeof source.avatarUrl === "string"
      && source.avatarUrl.length <= MAX_AVATAR_URL_LENGTH
      && SAFE_AVATAR_DATA_URL.test(source.avatarUrl)
        ? source.avatarUrl
        : DEFAULT_PROFILE.avatarUrl,
    bio: Array.from(bio).slice(0, MAX_BIO_LENGTH).join(""),
    theme: PROFILE_THEMES.includes(source.theme)
      ? source.theme
      : DEFAULT_PROFILE.theme,
    language: PROFILE_LANGUAGES.includes(source.language)
      ? source.language
      : DEFAULT_PROFILE.language,
  };
}

/**
 * Validate a top-level `region` update for PATCH /api/auth/profile.
 * Region lives on the User document (not inside `profile`), so it is kept
 * out of parseProfileUpdate/sanitizeProfile to preserve their exact shapes.
 */
export function parseRegionUpdate(value) {
  if (value === null || value === undefined) {
    return { region: "" };
  }
  if (typeof value !== "string") {
    return { error: "Hudud matn bo‘lishi kerak." };
  }
  const region = value.trim();
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\u007F]/.test(region) || Array.from(region).length > MAX_REGION_LENGTH) {
    return { error: `Hudud ${MAX_REGION_LENGTH} belgidan oshmasligi kerak.` };
  }
  return { region };
}

/** Validate a top-level `dailyGoalLessons` update (integer 1–10). */
export function parseDailyGoalUpdate(value) {
  if (!Number.isInteger(value) || value < MIN_DAILY_GOAL_LESSONS || value > MAX_DAILY_GOAL_LESSONS) {
    return { error: `Kunlik dars maqsadi ${MIN_DAILY_GOAL_LESSONS} dan ${MAX_DAILY_GOAL_LESSONS} gacha butun son bo‘lishi kerak.` };
  }
  return { dailyGoalLessons: value };
}

export function sanitizeDailyGoalLessons(value) {
  return Number.isInteger(value) && value >= MIN_DAILY_GOAL_LESSONS && value <= MAX_DAILY_GOAL_LESSONS
    ? value
    : MIN_DAILY_GOAL_LESSONS;
}

export function sanitizeRegion(value) {
  return typeof value === "string" ? value.trim().slice(0, MAX_REGION_LENGTH) : "";
}

export function parseProfileUpdate(input) {
  if (!isPlainObject(input)) {
    return { error: "Profil ma’lumotlari obyekt bo‘lishi kerak." };
  }

  const unknownFields = Object.keys(input).filter((key) => !allowedFields.has(key));
  if (unknownFields.length > 0) {
    return { error: "Profilga tegishli bo‘lmagan maydonlar mavjud." };
  }

  const update = {};

  if ("avatarColor" in input) {
    if (!AVATAR_COLORS.includes(input.avatarColor)) {
      return { error: "Avatar rangi ruxsat etilgan ranglardan biri bo‘lishi kerak." };
    }
    update.avatarColor = input.avatarColor;
  }

  if ("avatarIcon" in input) {
    if (!AVATAR_ICONS.includes(input.avatarIcon)) {
      return { error: "Avatar belgisi ruxsat etilgan belgilardan biri bo‘lishi kerak." };
    }
    update.avatarIcon = input.avatarIcon;
  }

  if ("avatarUrl" in input) {
    if (input.avatarUrl !== "" && (
      typeof input.avatarUrl !== "string"
      || input.avatarUrl.length > MAX_AVATAR_URL_LENGTH
      || !SAFE_AVATAR_DATA_URL.test(input.avatarUrl)
    )) {
      return { error: "Avatar rasmi noto‘g‘ri yoki juda katta." };
    }
    update.avatarUrl = input.avatarUrl;
  }

  if ("bio" in input) {
    if (typeof input.bio !== "string" || Array.from(input.bio.trim()).length > MAX_BIO_LENGTH) {
      return { error: `Tarjimai hol ${MAX_BIO_LENGTH} belgidan oshmasligi kerak.` };
    }
    update.bio = input.bio.trim();
  }

  if ("theme" in input) {
    if (!PROFILE_THEMES.includes(input.theme)) {
      return { error: "Mavzu noto‘g‘ri." };
    }
    update.theme = input.theme;
  }

  if ("language" in input) {
    if (!PROFILE_LANGUAGES.includes(input.language)) {
      return { error: "Til noto‘g‘ri." };
    }
    update.language = input.language;
  }

  if (Object.keys(update).length === 0) {
    return { error: "Yangilanadigan profil maydonlari ko‘rsatilmagan." };
  }

  return { update };
}
