export const AVATAR_PALETTE = Object.freeze({
  forest: { bg: "#e4f0e7", ink: "#245c45", swatch: "#245c45" },
  ocean: { bg: "#e3eff8", ink: "#1d4e75", swatch: "#2b6ea8" },
  violet: { bg: "#eee8fb", ink: "#5b3a9c", swatch: "#6d4fc2" },
  amber: { bg: "#fdf1dd", ink: "#915706", swatch: "#d98a1c" },
  rose: { bg: "#fce8ec", ink: "#a32648", swatch: "#cf4d70" },
  slate: { bg: "#e9edf2", ink: "#344054", swatch: "#475467" },
});

export const AVATAR_ICONS = Object.freeze(["", "🎓", "📚", "♟️", "💡", "🚀", "🌱", "🎨", "🏆"]);
export const PROFILE_THEMES = Object.freeze(["light", "dark"]);
export const PROFILE_LANGUAGES = Object.freeze(["uz", "ru", "en"]);
export const MAX_BIO_LENGTH = 240;

export const DEFAULT_PROFILE = Object.freeze({
  avatarColor: "forest",
  avatarIcon: "",
  bio: "",
  theme: "light",
  language: "uz",
});

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function getProfile(user) {
  const source = isPlainObject(user?.profile) ? user.profile : {};
  return {
    avatarColor: Object.hasOwn(AVATAR_PALETTE, source.avatarColor)
      ? source.avatarColor
      : DEFAULT_PROFILE.avatarColor,
    avatarIcon: AVATAR_ICONS.includes(source.avatarIcon)
      ? source.avatarIcon
      : DEFAULT_PROFILE.avatarIcon,
    bio: typeof source.bio === "string" ? source.bio : "",
    theme: PROFILE_THEMES.includes(source.theme)
      ? source.theme
      : DEFAULT_PROFILE.theme,
    language: PROFILE_LANGUAGES.includes(source.language)
      ? source.language
      : DEFAULT_PROFILE.language,
  };
}

export function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join("").toUpperCase();
  return `${Array.from(parts[0])[0] || ""}${Array.from(parts[parts.length - 1])[0] || ""}`.toUpperCase();
}

export function getAvatarStyle(avatarColor) {
  const palette = AVATAR_PALETTE[avatarColor] || AVATAR_PALETTE[DEFAULT_PROFILE.avatarColor];
  return { backgroundColor: palette.bg, color: palette.ink };
}
