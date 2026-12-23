import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.join(__dirname, "..", "locales");

const translations = {
  en: JSON.parse(fs.readFileSync(path.join(localesDir, "en.json"), "utf8")),
  uz: JSON.parse(fs.readFileSync(path.join(localesDir, "uz.json"), "utf8")),
  ru: JSON.parse(fs.readFileSync(path.join(localesDir, "ru.json"), "utf8")),
};

export const SUPPORTED_LANGUAGES = ["en", "uz", "ru"];

export function t(lang, key, vars = {}) {
  const safeLang = SUPPORTED_LANGUAGES.includes(lang) ? lang : "uz";
  const parts = key.split(".");
  let value = translations[safeLang];
  for (const part of parts) {
    value = value?.[part];
  }
  if (typeof value !== "string") {
    let fallback = translations.en;
    for (const part of parts) {
      fallback = fallback?.[part];
    }
    value = typeof fallback === "string" ? fallback : key;
  }
  return value.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ""));
}
