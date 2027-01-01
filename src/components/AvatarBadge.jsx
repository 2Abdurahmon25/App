import { getAvatarStyle, getInitials, sanitizeAvatarUrl } from "../utils/profile.js";
import "./AvatarBadge.css";

const FRAME_IDS = ["bronze", "silver", "gold", "emerald", "aurora", "obsidian"];
const BACKGROUND_IDS = ["paper", "forest", "dusk", "amber", "slate", "ocean", "aurora"];

/**
 * Clean geometric/initials learner badge with an equipped frame ring and
 * background wash. Accepts a full user object (auth `user`, rewards summary,
 * or a leaderboard entry) or explicit props. Frames/backgrounds only —
 * no pets, no mascots.
 */
export default function AvatarBadge({
  user,
  name,
  avatarColor,
  avatarIcon,
  avatarUrl,
  equippedFrame,
  equippedBackground,
  size = "md",
  className = "",
}) {
  const source = user && typeof user === "object" ? user : {};
  const profile = source.profile && typeof source.profile === "object" ? source.profile : {};
  const displayName = name || source.name || "";
  const color = avatarColor || profile.avatarColor || source.avatarColor || "forest";
  const icon = avatarIcon ?? profile.avatarIcon ?? source.avatarIcon ?? "";
  const customImage = sanitizeAvatarUrl(avatarUrl ?? profile.avatarUrl ?? source.avatarUrl ?? "");
  const frameValue = equippedFrame || profile.equippedFrame || source.equippedFrame || "none";
  const backgroundValue =
    equippedBackground || profile.equippedBackground || source.equippedBackground || "default";
  const frame = FRAME_IDS.includes(frameValue) ? frameValue : "none";
  const background = BACKGROUND_IDS.includes(backgroundValue) ? backgroundValue : "default";

  return (
    <span
      className={`avatar-badge avatar-badge--${size} avatar-badge-bg-${background} ${className}`}
      aria-hidden="true"
    >
      <span
        className={`avatar-badge-frame avatar-badge-frame--${frame}`}
        style={getAvatarStyle(color)}
      >
        {customImage ? (
          <img className="avatar-badge-img" src={customImage} alt="" decoding="async" />
        ) : (
          icon || getInitials(displayName)
        )}
      </span>
    </span>
  );
}
