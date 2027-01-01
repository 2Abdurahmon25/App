import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import ProfilePreviewCard from "../components/ProfilePreviewCard.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import {
  AVATAR_ICONS,
  AVATAR_PALETTE,
  MAX_BIO_LENGTH,
  PROFILE_LANGUAGES,
  PROFILE_THEMES,
  getInitials,
  getProfile,
  readAvatarFileAsDataUrl,
} from "../utils/profile.js";
import "./AccountSettings.css";

export default function AccountSettings() {
  const { user, updateProfile, updatePassword } = useAuth();
  const { theme, setTheme, language, setLanguage, t } = usePreferences();
  const savedProfile = getProfile(user);

  const [name, setName] = useState(user?.name || "");
  const [avatarColor, setAvatarColor] = useState(savedProfile.avatarColor);
  const [avatarIcon, setAvatarIcon] = useState(savedProfile.avatarIcon);
  const [avatarUrl, setAvatarUrl] = useState(savedProfile.avatarUrl);
  const [avatarImageError, setAvatarImageError] = useState("");
  const [bio, setBio] = useState(savedProfile.bio);
  const [region, setRegion] = useState(user?.region || "");
  const [dailyGoalLessons, setDailyGoalLessons] = useState(user?.dailyGoalLessons || 1);
  const [formTheme, setFormTheme] = useState(null);
  const [formLanguage, setFormLanguage] = useState(null);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const selectedTheme = formTheme ?? theme;
  const selectedLanguage = formLanguage ?? language;
  const previewDisplayName = name.trim() || user?.name || t("dashboard.accountOwner");
  const hydratedUserIdRef = useRef(null);

  useEffect(() => {
    // Only rehydrate editable fields when a different account signs in, so
    // sidebar preference syncs never overwrite unsaved form edits.
    const userId = user?.id || null;
    if (!userId || hydratedUserIdRef.current === userId) return;
    hydratedUserIdRef.current = userId;
    setName(user.name || "");
    const nextProfile = getProfile(user);
    setAvatarColor(nextProfile.avatarColor);
    setAvatarIcon(nextProfile.avatarIcon);
    setAvatarUrl(nextProfile.avatarUrl);
    setBio(nextProfile.bio);
    setRegion(user.region || "");
    setDailyGoalLessons(user.dailyGoalLessons || 1);
  }, [user]);

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setIsSavingProfile(true);
    setProfileMessage("");
    setProfileError("");
    try {
      const updatedUser = await updateProfile({
        name,
        region: region.trim(),
        dailyGoalLessons: Number(dailyGoalLessons),
        profile: {
          avatarColor,
          avatarIcon,
          avatarUrl,
          bio,
          theme: selectedTheme,
          language: selectedLanguage,
        },
      });
      const nextProfile = getProfile(updatedUser);
      setName(updatedUser.name);
      setAvatarColor(nextProfile.avatarColor);
      setAvatarIcon(nextProfile.avatarIcon);
      setAvatarUrl(nextProfile.avatarUrl);
      setBio(nextProfile.bio);
      setRegion(updatedUser.region || "");
      setDailyGoalLessons(updatedUser.dailyGoalLessons || 1);
      setFormTheme(null);
      setFormLanguage(null);
      setTheme(nextProfile.theme);
      setLanguage(nextProfile.language);
      setProfileMessage(t("settings.profileUpdated"));
    } catch (error) {
      setProfileError(error.message || t("settings.profileError"));
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleAvatarFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAvatarImageError("");
    try {
      const dataUrl = await readAvatarFileAsDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch {
      setAvatarImageError(t("settings.avatarImageError"));
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setIsSavingPassword(true);
    setPasswordMessage("");
    setPasswordError("");
    try {
      const result = await updatePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setPasswordMessage(result.message || t("settings.passwordUpdated"));
    } catch (error) {
      setPasswordError(error.message || t("settings.passwordError"));
    } finally {
      setIsSavingPassword(false);
    }
  }

  return (
    <div className="account-settings-page">
      <DashboardSidebar activeItem="settings" />
      <main className="account-settings-main">
        <header className="account-settings-heading">
          <span className="account-settings-eyebrow">{t("settings.eyebrow")}</span>
          <h1>{t("settings.title")}</h1>
          <p>{t("settings.description")}</p>
        </header>

        <div className="account-settings-column">
          <ProfilePreviewCard
            user={user}
            name={name}
            bio={bio}
            avatarColor={avatarColor}
            avatarIcon={avatarIcon}
            avatarUrl={avatarUrl}
            theme={formTheme ?? theme}
            language={formLanguage ?? language}
            t={t}
          />

          <section className="account-settings-panel">
            <h2>{t("settings.updatePassword")}</h2>
            <form onSubmit={handlePasswordSubmit}>
              <label>
                {t("settings.currentPassword")}
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>
              <label>
                {t("settings.newPassword")}
                <input
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </label>
              {passwordError && <p className="account-settings-error" role="alert">{passwordError}</p>}
              {passwordMessage && <p className="account-settings-success" role="status">{passwordMessage}</p>}
              <button type="submit" disabled={isSavingPassword}>
                {isSavingPassword ? t("settings.updating") : t("settings.updatePassword")}
              </button>
            </form>
          </section>
        </div>

        <section className="account-settings-panel">
          <h2>{t("settings.customize")}</h2>
          <p>{user?.email}</p>

          <form onSubmit={handleProfileSubmit}>
            <label>
              {t("settings.name")}
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                autoComplete="name"
                required
              />
            </label>

            <label>
              {t("settings.bio")}
              <textarea
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                maxLength={MAX_BIO_LENGTH}
                rows={3}
                placeholder={t("settings.bioPlaceholder")}
              />
              <span className="profile-field-hint">{bio.length}/{MAX_BIO_LENGTH}</span>
            </label>

            <label>
              {t("settings.region")}
              <input
                type="text"
                value={region}
                onChange={(event) => setRegion(event.target.value)}
                maxLength={60}
                placeholder={t("settings.regionPlaceholder")}
                autoComplete="address-level1"
              />
              <span className="profile-field-hint">{t("settings.regionHint")}</span>
            </label>

            <label>
              {t("settings.dailyGoal")}
              <input
                type="number"
                min="1"
                max="10"
                step="1"
                value={dailyGoalLessons}
                onChange={(event) => setDailyGoalLessons(event.target.value)}
              />
              <span className="profile-field-hint">{t("settings.dailyGoalHint")}</span>
            </label>

            <Link className="btn btn-secondary profile-shop-link" to="/rewards">
              ◆ {t("settings.openShop")}
            </Link>

            <fieldset className="profile-option-group">
              <legend>{t("settings.avatarImage")}</legend>
              <div className="profile-avatar-upload-row">
                <label className="btn btn-secondary profile-upload-btn">
                  {t("settings.uploadAvatar")}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarFileChange}
                    className="sr-only"
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setAvatarUrl("");
                      setAvatarImageError("");
                    }}
                  >
                    {t("settings.removeAvatar")}
                  </button>
                )}
              </div>
              <span className="profile-field-hint">{t("settings.avatarImageHint")}</span>
              {avatarImageError && (
                <p className="account-settings-error" role="alert">{avatarImageError}</p>
              )}
            </fieldset>

            <fieldset className="profile-option-group">
              <legend>{t("settings.avatarColor")}</legend>
              <div className="profile-swatch-row">
                {Object.entries(AVATAR_PALETTE).map(([key, palette]) => (
                  <button
                    key={key}
                    type="button"
                    aria-label={t(`settings.color.${key}`)}
                    aria-pressed={avatarColor === key}
                    title={t(`settings.color.${key}`)}
                    className={`profile-swatch ${avatarColor === key ? "is-active" : ""}`}
                    style={{ backgroundColor: palette.swatch }}
                    onClick={() => setAvatarColor(key)}
                  >
                    {avatarColor === key && <span aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="profile-option-group">
              <legend>{t("settings.avatarIcon")}</legend>
              <div className="profile-chip-row">
                {AVATAR_ICONS.map((icon) => (
                  <button
                    key={icon || "initials"}
                    type="button"
                    aria-label={icon || t("settings.initials")}
                    aria-pressed={avatarIcon === icon}
                    className={`profile-chip ${avatarIcon === icon ? "is-active" : ""}`}
                    onClick={() => setAvatarIcon(icon)}
                  >
                    {icon || getInitials(previewDisplayName)}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="profile-preference-row">
              <fieldset className="profile-option-group">
                <legend>{t("settings.theme")}</legend>
                <div className="profile-chip-row">
                  {PROFILE_THEMES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={selectedTheme === mode}
                      className={`profile-chip ${selectedTheme === mode ? "is-active" : ""}`}
                      onClick={() => setFormTheme(mode)}
                    >
                      {t(`preferences.${mode}`)}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="profile-option-group">
                <legend>{t("settings.language")}</legend>
                <div className="profile-chip-row">
                  {PROFILE_LANGUAGES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={selectedLanguage === code}
                      className={`profile-chip ${selectedLanguage === code ? "is-active" : ""}`}
                      onClick={() => setFormLanguage(code)}
                    >
                      {code.toUpperCase()}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            {profileError && <p className="account-settings-error" role="alert">{profileError}</p>}
            {profileMessage && <p className="account-settings-success" role="status">{profileMessage}</p>}
            <button type="submit" disabled={isSavingProfile}>
              {isSavingProfile ? t("settings.saving") : t("settings.saveProfile")}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
