import { useEffect, useState } from "react";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import "./AccountSettings.css";

export default function AccountSettings() {
  const { user, updateProfile, updatePassword } = useAuth();
  const { t } = usePreferences();
  const [name, setName] = useState(user?.name || "");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    // Keep the editable field aligned when auth data loads or changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(user?.name || "");
  }, [user?.name]);

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setIsSavingProfile(true);
    setProfileMessage("");
    setProfileError("");
    try {
      const updatedUser = await updateProfile(name);
      setName(updatedUser.name);
      setProfileMessage(t("settings.profileUpdated"));
    } catch (error) {
      setProfileError(error.message || t("settings.profileError"));
    } finally {
      setIsSavingProfile(false);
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

        <section className="account-settings-panel">
          <h2>{t("settings.profile")}</h2>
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
            {profileError && <p className="account-settings-error" role="alert">{profileError}</p>}
            {profileMessage && <p className="account-settings-success" role="status">{profileMessage}</p>}
            <button type="submit" disabled={isSavingProfile}>
              {isSavingProfile ? t("settings.saving") : t("settings.saveProfile")}
            </button>
          </form>
        </section>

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
      </main>
    </div>
  );
}
