import { useState } from "react";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import "./AccountSettings.css";

export default function AccountSettings() {
  const { user, updateProfile, updatePassword } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setIsSavingProfile(true);
    setProfileMessage("");
    setProfileError("");
    try {
      const updatedUser = await updateProfile(name);
      setName(updatedUser.name);
      setProfileMessage("Ismingiz yangilandi.");
    } catch (error) {
      setProfileError(error.message || "Profilni yangilab bo‘lmadi.");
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
      setPasswordMessage(result.message || "Parolingiz yangilandi.");
    } catch (error) {
      setPasswordError(error.message || "Parolni yangilab bo‘lmadi.");
    } finally {
      setIsSavingPassword(false);
    }
  }

  return (
    <div className="account-settings-page">
      <DashboardSidebar activeItem="settings" />
      <main className="account-settings-main">
        <header className="account-settings-heading">
          <span className="account-settings-eyebrow">HISOB SOZLAMALARI</span>
          <h1>Shaxsiy ma’lumotlar</h1>
          <p>Profil nomi va parolingizni yangilang.</p>
        </header>

        <section className="account-settings-panel">
          <h2>Profil</h2>
          <p>{user?.email}</p>
          <form onSubmit={handleProfileSubmit}>
            <label>
              Ism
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
              {isSavingProfile ? "Saqlanmoqda…" : "Profilni saqlash"}
            </button>
          </form>
        </section>

        <section className="account-settings-panel">
          <h2>Parolni yangilash</h2>
          <form onSubmit={handlePasswordSubmit}>
            <label>
              Joriy parol
              <input
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
            <label>
              Yangi parol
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
              {isSavingPassword ? "Yangilanmoqda…" : "Parolni yangilash"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
