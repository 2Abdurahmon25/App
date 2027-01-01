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
export const MAX_AVATAR_URL_LENGTH = 280_000;
export const SAFE_AVATAR_DATA_URL = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

export const DEFAULT_PROFILE = Object.freeze({
  avatarColor: "forest",
  avatarIcon: "",
  avatarUrl: "",
  bio: "",
  theme: "light",
  language: "uz",
});

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function sanitizeAvatarUrl(value) {
  return typeof value === "string"
    && value.length <= MAX_AVATAR_URL_LENGTH
    && SAFE_AVATAR_DATA_URL.test(value)
    ? value
    : "";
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
    avatarUrl: sanitizeAvatarUrl(source.avatarUrl),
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

/**
 * Resize and encode a user-selected image file into a compact data URL
 * that satisfies the backend's SAFE_AVATAR_DATA_URL and MAX_AVATAR_URL_LENGTH limits.
 */
export function readAvatarFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      reject(new Error("INVALID_TYPE"));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 256;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round((img.width || maxDim) * scale));
      const height = Math.max(1, Math.round((img.height || maxDim) * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("CANVAS_UNAVAILABLE"));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      const candidates = [
        canvas.toDataURL("image/webp", 0.85),
        canvas.toDataURL("image/jpeg", 0.85),
        canvas.toDataURL("image/jpeg", 0.65),
      ];
      const valid = candidates.find(
        (url) => url.length <= MAX_AVATAR_URL_LENGTH && SAFE_AVATAR_DATA_URL.test(url),
      );
      if (!valid) {
        reject(new Error("IMAGE_TOO_LARGE"));
        return;
      }
      resolve(valid);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("IMAGE_LOAD_FAILED"));
    };

    img.src = objectUrl;
  });
}
