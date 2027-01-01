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
}
