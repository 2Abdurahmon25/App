import enMessages from "../locales/en.json";
import ruMessages from "../locales/ru.json";
import uzMessages from "../locales/uz.json";

const messages = { uz: uzMessages, ru: ruMessages, en: enMessages };
const SUPPORTED = ["uz", "ru", "en"];

/** Translate using the language persisted by PreferencesContext. */
export function translateMessage(key, params) {
  let language = "uz";
  try {
    const stored = window.localStorage.getItem("edu-language");
    if (SUPPORTED.includes(stored)) language = stored;
  } catch {
    // Storage unavailable (private mode / non-browser): keep the fallback.
  }
  let text = messages[language][key] || messages.uz[key] || key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value ?? ""));
    }
  }
  return text;
}
