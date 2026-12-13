import { useContext } from "react";
import PreferencesContext from "./preferencesContext.js";

export default function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error("usePreferences must be used inside a PreferencesProvider.");
  }
  return context;
}