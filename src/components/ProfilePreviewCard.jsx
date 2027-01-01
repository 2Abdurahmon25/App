import AvatarBadge from "./AvatarBadge.jsx";

export default function ProfilePreviewCard({
  user,
  name,
  bio,
  avatarColor,
  avatarIcon,
  avatarUrl,
  theme,
  language,
  t,
}) {
  const displayName = name?.trim() || user?.name || t("dashboard.accountOwner");

  return (
    <aside className="account-settings-panel profile-preview-panel" aria-label={t("settings.livePreview")}>
      <div className="profile-preview-header">
        <span className="account-settings-eyebrow">{t("settings.livePreview")}</span>
        <p>{t("settings.livePreviewSubtitle")}</p>
      </div>

      <div className="profile-preview-card">
        <div className="profile-preview-identity">
          <AvatarBadge
            user={user}
            name={displayName}
            avatarColor={avatarColor}
            avatarIcon={avatarIcon}
            avatarUrl={avatarUrl}
            size="lg"
          />
          <div>
            <h3>{displayName}</h3>
            <div className="profile-preview-badges">
              <span className="profile-preview-badge">{user?.role || "student"}</span>
              {user?.emailVerified && (
                <span className="profile-preview-badge is-verified">{t("settings.verifiedBadge")}</span>
              )}
            </div>
          </div>
        </div>

        <p className="profile-preview-bio">
          {bio?.trim() || t("settings.noBioPreview")}
        </p>

        <div className="profile-preview-meta">
          <span>{t("preferences.appearance")}: <strong>{t(`preferences.${theme}`)}</strong></span>
          <span>{t("preferences.language")}: <strong>{String(language || "en").toUpperCase()}</strong></span>
        </div>
      </div>
    </aside>
  );
}
