import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PreferencesContext from "../context/preferencesContext.js";
import "./QuickJumpPalette.css";

const API_BASE = import.meta.env.VITE_API_URL || "";

export default function QuickJumpPalette({ onToggleTheme, initialOpen = false }) {
  const { t, language, setLanguage, theme, setTheme, toggleTheme } = useContext(PreferencesContext);
  const navigate = useNavigate();
  const [open, setOpen] = useState(initialOpen);
  const [query, setQuery] = useState("");
  const [courses, setCourses] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuery("");
            setSelectedIndex(0);
            setCourses([]);
          }
          return next;
        });
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const trimmed = query.trim();
    if (!trimmed) {
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`${API_BASE}/api/courses?search=${encodeURIComponent(trimmed)}&limit=5`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : { courses: [] }))
        .then((data) => {
          setCourses(Array.isArray(data.courses) ? data.courses : []);
        })
        .catch((error) => {
          if (error.name !== "AbortError") setCourses([]);
        });
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const staticItems = useMemo(
    () => [
      { id: "dashboard", label: t("quickJump.dashboard"), action: () => navigate("/dashboard") },
      { id: "rewards", label: t("quickJump.rewards"), action: () => navigate("/rewards") },
      { id: "how", label: t("quickJump.howSparksWork"), action: () => navigate("/how-sparks-work") },
      { id: "leaderboard", label: t("quickJump.leaderboard"), action: () => navigate("/leaderboard") },
      { id: "settings", label: t("quickJump.settings"), action: () => navigate("/settings") },
      ...(onToggleTheme || toggleTheme || setTheme
        ? [
            {
              id: "theme",
              label: t("quickJump.toggleTheme"),
              action: () => {
                if (onToggleTheme) onToggleTheme();
                else if (toggleTheme) toggleTheme();
                else if (setTheme) setTheme(theme === "dark" ? "light" : "dark");
              },
            },
          ]
        : []),
      {
        id: "lang",
        label: t("quickJump.cycleLanguage"),
        action: () => {
          const order = ["en", "uz", "ru"];
          const next = order[(order.indexOf(language) + 1) % order.length];
          setLanguage(next);
        },
      },
    ],
    [t, navigate, onToggleTheme, language, setLanguage, setTheme, theme, toggleTheme],
  );

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedStatic = q
      ? staticItems.filter((item) => item.label.toLowerCase().includes(q))
      : staticItems;
    const courseItems = courses.map((course) => ({
      id: `course-${course._id}`,
      label: course.title,
      action: () => navigate(`/courses/${course._id}`),
    }));
    return [...courseItems, ...matchedStatic];
  }, [courses, navigate, query, staticItems]);

  if (!open) return null;

  const runItem = (item) => {
    if (!item) return;
    setOpen(false);
    item.action();
  };

  const handleListKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      runItem(items[selectedIndex]);
    }
  };

  return (
    <div className="quick-jump-backdrop" role="dialog" aria-modal="true" aria-label={t("quickJump.title")} onClick={() => setOpen(false)}>
      <div className="quick-jump-modal" onClick={(e) => e.stopPropagation()} onKeyDown={handleListKeyDown}>
        <input
          ref={inputRef}
          type="search"
          className="quick-jump-input"
          placeholder={t("quickJump.placeholder")}
          value={query}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            setSelectedIndex(0);
            if (!val.trim()) setCourses([]);
          }}
        />
        <ul className="quick-jump-list" role="listbox">
          {items.length === 0 ? (
            <li className="quick-jump-empty">{t("quickJump.noResults")}</li>
          ) : (
            items.map((item, idx) => (
              <li key={item.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={idx === selectedIndex}
                  className={`quick-jump-item${idx === selectedIndex ? " is-selected" : ""}`}
                  onClick={() => runItem(item)}
                >
                  {item.label}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
