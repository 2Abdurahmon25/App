import { useCallback, useEffect, useMemo, useState } from "react";
import enMessages from "../locales/en.json";
import ruMessages from "../locales/ru.json";
import uzMessages from "../locales/uz.json";
import useAuth from "./useAuth.js";
import PreferencesContext from "./preferencesContext.js";
import { PROFILE_LANGUAGES, PROFILE_THEMES } from "../utils/profile.js";

const languages = ["uz", "ru", "en"];
const ACCENT_THEMES = ["forest", "dark_emerald", "midnight_indigo", "warm_paper", "ocean_slate", "amber_studio"];

const messages = {
  uz: uzMessages,
  ru: ruMessages,
  en: enMessages,
};

function readStoredValue(key, allowedValues, fallback) {
  if (typeof window === "undefined") return fallback;
  const storedValue = window.localStorage.getItem(key);
  return allowedValues.includes(storedValue) ? storedValue : fallback;
}

export function PreferencesProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id || null;
  const [themeOverride, setThemeOverride] = useState({ userId: null, value: null });
  const [languageOverride, setLanguageOverride] = useState({ userId: null, value: null });

  // Saved account preferences take effect on sign-in; local toggles override
  // them for the active account and are synced back to the profile API.
  const theme = (themeOverride.userId === userId ? themeOverride.value : null)
    || (PROFILE_THEMES.includes(user?.profile?.theme)
      ? user.profile.theme
      : readStoredValue("edu-theme", PROFILE_THEMES, "light"));
  const language = (languageOverride.userId === userId ? languageOverride.value : null)
    || (PROFILE_LANGUAGES.includes(user?.profile?.language)
      ? user.profile.language
      : readStoredValue("edu-language", languages, "uz"));

  const setTheme = useCallback(
    (value) => setThemeOverride({ userId, value }),
    [userId],
  );
  const setLanguage = useCallback(
    (value) => setLanguageOverride({ userId, value }),
    [userId],
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("edu-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    window.localStorage.setItem("edu-language", language);
  }, [language]);

  // Equipped accent theme from the account wins on load; guests keep their
  // last stored accent. Independent of the light/dark theme persistence.
  const accentTheme = ACCENT_THEMES.includes(user?.equippedAccentTheme)
    ? user.equippedAccentTheme
    : readStoredValue("edu-accent", ACCENT_THEMES, "forest");

  useEffect(() => {
    document.documentElement.dataset.accent = accentTheme;
    window.localStorage.setItem("edu-accent", accentTheme);
  }, [accentTheme]);

  const t = useCallback((key, params) => {
    const template = messages[language]?.[key] ?? messages.uz?.[key];
    let text = template !== undefined ? template : (params?.defaultValue ?? key);
    if (params) {
      for (const [name, value] of Object.entries(params)) {
        if (name === "defaultValue") continue;
        const replacement = String(value ?? "");
        text = text.replaceAll(`{{${name}}}`, replacement);
        text = text.replaceAll(`{${name}}`, replacement);
      }
    }
    return text;
  }, [language]);
  const value = useMemo(() => ({
    theme,
    setTheme,
    language,
    setLanguage,
    t,
  }), [theme, setTheme, language, setLanguage, t]);

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}
