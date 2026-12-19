import { useCallback, useEffect, useMemo, useState } from "react";
import enMessages from "../locales/en.json";
import ruMessages from "../locales/ru.json";
import uzMessages from "../locales/uz.json";
import PreferencesContext from "./preferencesContext.js";

const languages = ["uz", "ru", "en"];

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
  const [theme, setTheme] = useState(() =>
    readStoredValue("edu-theme", ["light", "dark"], "light"),
  );
  const [language, setLanguage] = useState(() =>
    readStoredValue("edu-language", languages, "uz"),
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("edu-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    window.localStorage.setItem("edu-language", language);
  }, [language]);

  const t = useCallback((key) => messages[language][key] || messages.uz[key] || key, [language]);
  const value = useMemo(() => ({
    theme,
    setTheme,
    language,
    setLanguage,
    t,
  }), [theme, language, t]);

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}
