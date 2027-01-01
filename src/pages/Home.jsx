import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import ChessLessonBoard from "../components/ChessLessonBoard.jsx";
import CourseCard from "../components/CourseCard.jsx";
import { CHESS_LESSONS } from "../components/chessLogic.js";
import { getCoursesCatalog, getPlatformStats } from "../api/courses.js";
import { getLocalizedCourseCategory } from "../utils/course.js";
import usePreferences from "../context/usePreferences.js";
import "./Home.css";

const QUIZ_SUBJECTS = [
  { id: "languages", answer: 0, search: "language" },
  { id: "web", answer: 1, search: "web" },
  { id: "data", answer: 2, search: "python" },
  { id: "math", answer: 1, search: "math", topicNoteKey: "home.quizMathTopicNote" },
  { id: "design", answer: 1, search: "design" },
];

const STEPS = ["step1", "step2", "step3", "step4"];
const TABS = [
  { id: "quiz", labelKey: "home.tabQuiz" },
  { id: "chess", labelKey: "home.tabChess" },
  { id: "cosmetics", labelKey: "home.tabCosmetics" },
];
const FRAMES = ["bronze", "silver", "gold", "emerald", "aurora", "obsidian"];
const BACKGROUNDS = ["paper", "forest", "dusk", "amber", "slate", "ocean"];
const SHOWCASE_MODES = [
  { id: "student", points: ["p1", "p2", "p3"], route: "/dashboard" },
  { id: "teacher", points: ["p1", "p2", "p3"], route: "/teacher/dashboard" },
  { id: "workspace", points: ["p1", "p2", "p3"], route: "/courses" },
  { id: "quiz", points: ["p1", "p2", "p3"], route: "/quizzes" },
  { id: "studio", points: ["p1", "p2", "p3"], route: "/manage/courses" },
];

const FAQ_ITEMS = ["free", "languages", "lives", "rank", "certificates"];
const STUDIO_TRACKS = ["languages", "math", "chess", "it"];
const CARD_STACKS = [
  {
    id: "tech",
    cards: [
      { title: "HTML, CSS & JS", tag: "Web", image: "/images/course-covers/web.jpg", link: "/courses?search=web" },
      { title: "Python & Data", tag: "Data", image: "/images/course-covers/data.jpg", link: "/courses?search=python" },
      { title: "UI/UX Design", tag: "Design", image: "/images/course-covers/design.jpg", link: "/courses?search=design" },
    ],
  },
  {
    id: "logic",
    cards: [
      { title: "Chess Tactics", tag: "Chess", image: "/images/course-covers/chess.jpg", link: "/courses?search=chess" },
      { title: "Applied Math", tag: "Math", image: "/images/course-covers/math.jpg", link: "/courses?search=math" },
      { title: "Data Logic", tag: "Data", image: "/images/course-covers/data.jpg", link: "/courses?search=python" },
    ],
  },
  {
    id: "languages",
    cards: [
      { title: "English", tag: "Languages", image: "/images/course-covers/languages.jpg", link: "/courses?search=language" },
      { title: "Visual Design", tag: "Design", image: "/images/course-covers/design.jpg", link: "/courses?search=design" },
      { title: "Web Projects", tag: "Web", image: "/images/course-covers/web.jpg", link: "/courses?search=web" },
    ],
  },
];

function StatIcon({ type }) {
  if (type === "courses") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }
  if (type === "students") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (type === "tracks") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function DirectionIcon({ category }) {
  const key = String(category || "").toLowerCase();
  if (/chess|strategy/.test(key)) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 21h6M8 18h8l-1-4H9l-1 4zM12 3a3 3 0 0 0-3 3c0 1.4.9 2.6 2.2 2.9L10 14h4l-1.2-5.1A3 3 0 0 0 15 6a3 3 0 0 0-3-3z" />
      </svg>
    );
  }
  if (/math/.test(key)) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="2" width="16" height="20" rx="2" />
        <path d="M8 6h8M8 12h2M14 12h2M8 16h2M14 16h2" />
      </svg>
    );
  }
  if (/software|it|program|web|code/.test(key)) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    );
  }
  if (/language/.test(key)) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </svg>
    );
  }
  if (/design|creativ/.test(key)) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19l7-7 3 3-7 7-3-3z" />
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
      </svg>
    );
  }
  if (/business|finance/.test(key)) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3v18h18" />
        <path d="m7 14 4-4 3 3 5-6" />
      </svg>
    );
  }
  if (/science|exam/.test(key)) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3" />
      </svg>
    );
  }
  if (/thinking|study/.test(key)) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2v.3h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z" />
      </svg>
    );
  }
  if (/career|everyday/.test(key)) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="7" width="20" height="14" rx="2" />
        <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg
      className="home-spark-icon"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2Z" />
    </svg>
  );
}

function LearningStudioCard({ t }) {
  return (
    <div className="home-studio-card" aria-labelledby="home-studio-title">
      <div className="home-card-top-bar" aria-hidden="true" />
      <div className="home-card-heading">
        <div>
          <p className="home-card-label">{t("home.workspace")}</p>
          <h2 id="home-studio-title">{t("home.studioTitle")}</h2>
        </div>
        <span className="home-card-badge">{t("home.free")}</span>
      </div>

      <ul className="home-studio-tracks" aria-label={t("home.studioTitle")}>
        {STUDIO_TRACKS.map((track) => (
          <li key={track} className="home-studio-track">{t(`home.track.${track}`)}</li>
        ))}
      </ul>

      <div className="home-studio-progress">
        <div className="home-studio-progress-row">
          <span>{t("home.studioProgressLabel")} ({t("home.samplePreview")})</span>
          <strong>68%</strong>
        </div>
        <div
          className="home-progress-track"
          role="progressbar"
          aria-label={t("home.studioProgressLabel")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={68}
        >
          <span style={{ width: "68%" }} />
        </div>
      </div>

      <div className="home-studio-milestone">
        <SparkIcon />
        <div>
          <strong>{t("home.studioMilestone")}</strong>
          <small>{t("home.studioMilestoneText")}</small>
        </div>
      </div>

      <div className="home-next-lesson">
        <div>
          <strong>{t("home.chooseCourse")}</strong>
          <small>{t("home.exploreCourses")}</small>
        </div>
        <Link className="home-lesson-link" to="/courses">
          {t("home.choose")}
        </Link>
      </div>
    </div>
  );
}

function QuizPlayground({ t }) {
  const questions = QUIZ_SUBJECTS.slice(0, 5);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [finished, setFinished] = useState(false);

  function selectAnswer(subjectId, index) {
    setAnswers((prev) => ({ ...prev, [subjectId]: index }));
  }

  function handleNext() {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setFinished(true);
    }
  }

  function handleRestart() {
    setAnswers({});
    setCurrentIndex(0);
    setFinished(false);
  }

  if (finished) {
    const score = questions.reduce(
      (sum, q) => sum + (answers[q.id] === q.answer ? 1 : 0),
      0,
    );
    return (
      <div className="home-quiz-single">
        <section className="home-quiz-subject-card">
          <div className="home-quiz-subject-header">
            <span className="home-quiz-subject-index" aria-hidden="true">✓</span>
            <div>
              <h3 className="home-quiz-subject-title">
                {score} / {questions.length}
              </h3>
              <p className="home-quiz-subject-desc">
                {t("home.quiz.completedPrompt", {
                  defaultValue: "Great job! Try the full Academia app to explore all courses and quizzes.",
                })}
              </p>
            </div>
          </div>
          <div className="home-quiz-actions">
            <Link className="btn btn-primary" to="/create-account">
              {t("home.quiz.tryApp", { defaultValue: "Try the app →" })}
            </Link>
            <button type="button" className="btn btn-secondary home-quiz-reset" onClick={handleRestart}>
              {t("home.quiz.reset")}
            </button>
          </div>
        </section>
      </div>
    );
  }

  const subject = questions[currentIndex];
  const selected = answers[subject.id] ?? null;
  const answered = selected !== null;
  const isCorrect = selected === subject.answer;

  return (
    <div className="home-quiz-single">
      <section
        key={subject.id}
        className="home-quiz-subject-card"
        aria-labelledby={`home-quiz-title-${subject.id}`}
      >
        <div className="home-quiz-subject-header">
          <span className="home-quiz-subject-index" aria-hidden="true">
            {String(currentIndex + 1).padStart(2, "0")} / {String(questions.length).padStart(2, "0")}
          </span>
              <div>
                <h3 id={`home-quiz-title-${subject.id}`} className="home-quiz-subject-title">
                  {t(`home.subject.${subject.id}`)}
                </h3>
                <p className="home-quiz-subject-desc">
                  {t(`home.quiz.${subject.id}.question`)}
                </p>
                {subject.topicNote && (
                  <p className="home-quiz-subject-note">{subject.topicNote}</p>
                )}
              </div>
            </div>

            <div
              className="home-quiz-options"
              role="group"
              aria-label={t(`home.quiz.${subject.id}.question`)}
            >
              {[0, 1, 2].map((index) => {
                const stateClass = !answered
                  ? ""
                  : index === subject.answer
                    ? "is-correct"
                    : index === selected
                      ? "is-wrong"
                      : "";
                return (
                  <button
                    key={index}
                    type="button"
                    className={`home-quiz-option ${stateClass}`}
                    aria-pressed={selected === index}
                    disabled={answered}
                    onClick={() => selectAnswer(subject.id, index)}
                  >
                    <span>{t(`home.quiz.${subject.id}.opt${index + 1}`)}</span>
                    {answered && index === subject.answer && <span aria-hidden="true">✓</span>}
                    {answered && index === selected && index !== subject.answer && <span aria-hidden="true">×</span>}
                  </button>
                );
              })}
            </div>

            {answered && (
              <>
                <p
                  className={`home-quiz-feedback ${isCorrect ? "is-correct" : "is-wrong"}`}
                  role="status"
                >
                  {t(isCorrect ? "home.quiz.correctFeedback" : "home.quiz.wrongFeedback")}
                </p>
                <p className="home-quiz-explanation">{t(`home.quiz.${subject.id}.explanation`)}</p>
              </>
            )}

            <div className="home-quiz-actions">
              {answered && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                >
                  {currentIndex < questions.length - 1
                    ? t("home.quiz.nextQuestion", { defaultValue: "Next question →" })
                    : t("home.quiz.finish", { defaultValue: "Finish →" })}
                </button>
              )}
              <Link className="home-quiz-link" to={`/courses?search=${encodeURIComponent(subject.search)}`}>
                {t("home.quiz.viewCourses")} →
              </Link>
            </div>
          </section>
    </div>
  );
}

function CosmeticsPlayground({ t }) {
  const navigate = useNavigate();
  const [frame, setFrame] = useState("gold");
  const [background, setBackground] = useState("forest");

  const handleSelectProfile = () => {
    try {
      sessionStorage.setItem(
        "academia_onboarding_profile",
        JSON.stringify({ frame, background }),
      );
    } catch {
      // Ignore storage errors in restricted environments.
    }
    navigate("/create-account");
  };

  return (
    <div className="home-cosmetics">
      <div className="home-cosmetics-preview-wrap">
        <div className={`home-cosmetics-preview bg-${background}`} aria-hidden="true">
          <div className={`home-cosmetic-badge frame-${frame}`}>
            <span className="home-cosmetics-spark"><SparkIcon /></span>
            <span className="home-cosmetic-initials">EF</span>
            <span className="home-cosmetic-name">{t("home.cosmeticsLearner")}</span>
          </div>
        </div>
        <p className="home-cosmetics-note">{t("home.cosmeticsEarnedOnly")}</p>
      </div>

      <div className="home-cosmetics-controls">
        <fieldset className="home-cosmetic-group">
          <legend>{t("home.cosmeticsFramesLabel")}</legend>
          <div className="home-cosmetic-swatches">
            {FRAMES.map((item) => (
              <button
                key={item}
                type="button"
                className={`home-swatch home-swatch-frame-${item} ${frame === item ? "is-active" : ""}`}
                aria-pressed={frame === item}
                onClick={() => setFrame(item)}
              >
                {t(`home.frame.${item}`)}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="home-cosmetic-group">
          <legend>{t("home.cosmeticsBackgroundsLabel")}</legend>
          <div className="home-cosmetic-swatches">
            {BACKGROUNDS.map((item) => (
              <button
                key={item}
                type="button"
                className={`home-swatch home-swatch-bg-${item} ${background === item ? "is-active" : ""}`}
                aria-pressed={background === item}
                onClick={() => setBackground(item)}
              >
                {t(`home.background.${item}`)}
              </button>
            ))}
          </div>
        </fieldset>
        <button
          type="button"
          className="btn btn-primary home-cosmetics-select"
          onClick={handleSelectProfile}
        >
          {t("home.cosmeticsSelect")}
        </button>
      </div>
    </div>
  );
}

function AnimatedStat({ target, icon, prefix = "", suffix = "", label, note }) {
  const [started, setStarted] = useState(false);
  const [count, setCount] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || started) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [started]);

  useEffect(() => {
    if (!started) return undefined;
    const prefersReduced =
      typeof window !== "undefined"
      && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced || target === 0) {
      const id = window.requestAnimationFrame(() => setCount(target));
      return () => window.cancelAnimationFrame(id);
    }

    const duration = 1200;
    const startTime = performance.now();
    let frameId = 0;

    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * target));
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        setCount(target);
      }
    }

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [started, target]);

  return (
    <article className="home-stat-card" ref={ref}>
      <div className="home-stat-top">
        <span className="home-stat-icon" aria-hidden="true">
          <StatIcon type={icon} />
        </span>
      </div>
      <strong className="home-stat-value" aria-label={`${prefix}${target}${suffix}`}>
        {prefix && <span className="home-stat-affix" aria-hidden="true">{prefix}</span>}
        <span aria-hidden="true">{count.toLocaleString()}</span>
        {suffix && <span className="home-stat-affix" aria-hidden="true">{suffix}</span>}
      </strong>
      <span className="home-stat-label">{label}</span>
      {note && <span className="home-stat-note">{note}</span>}
    </article>
  );
}

function Home() {
  const { t } = usePreferences();
  const [openFaqs, setOpenFaqs] = useState(() => new Set());
  const [faqVisible, setFaqVisible] = useState(false);
  const [showcaseMode, setShowcaseMode] = useState("student");
  const [roleView, setRoleView] = useState("student");
  const [recentCourses, setRecentCourses] = useState([]);
  const [recentTotal, setRecentTotal] = useState(null);
  const [recentCategories, setRecentCategories] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({});
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState("");
  const [platformStats, setPlatformStats] = useState(null);
  const faqSectionRef = useRef(null);
  const faqTriggerRefs = useRef([]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    Promise.allSettled([
      getCoursesCatalog({ sort: "newest", limit: 6 }, controller.signal),
      getPlatformStats(controller.signal),
    ]).then(([catalogRes, statsRes]) => {
      if (!active) return;
      if (catalogRes.status === "fulfilled") {
        setRecentCourses(catalogRes.value.courses || []);
        setRecentTotal(catalogRes.value.pagination?.total ?? null);
        setRecentCategories(catalogRes.value.categories || []);
        setCategoryCounts(catalogRes.value.categoryCounts || {});
      } else if (catalogRes.reason?.name !== "AbortError") {
        setRecentError(catalogRes.reason?.message || "__default__");
      }
      if (statsRes.status === "fulfilled") {
        setPlatformStats(statsRes.value);
      }
      setRecentLoading(false);
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const el = faqSectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setFaqVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const toggleFaq = (item) => {
    setOpenFaqs((prev) => {
      const next = new Set(prev);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      return next;
    });
  };

  const allFaqsOpen = openFaqs.size === FAQ_ITEMS.length;
  const toggleAllFaqs = () => {
    setOpenFaqs(allFaqsOpen ? new Set() : new Set(FAQ_ITEMS));
  };

  const handleFaqKeyDown = (e, index) => {
    const last = FAQ_ITEMS.length - 1;
    let nextIndex = null;
    if (e.key === "ArrowDown") nextIndex = index === last ? 0 : index + 1;
    else if (e.key === "ArrowUp") nextIndex = index === 0 ? last : index - 1;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = last;
    if (nextIndex !== null) {
      e.preventDefault();
      faqTriggerRefs.current[nextIndex]?.focus();
    }
  };
  const [openStack, setOpenStack] = useState(null);
  const [activeTab, setActiveTab] = useState("quiz");
  const demoLesson = CHESS_LESSONS[2];

  return (
    <div className="home-page">
      <Navbar />
      <main>
        <section className="home-hero">
          <div className="home-hero-inner">
            <div className="home-hero-copy">
              <h1>{t("home.hero")}</h1>
              <p className="home-hero-description">{t("home.subtitle")}</p>
              <div className="home-hero-actions">
                <Link className="btn btn-primary" to="/courses">
                  {t("home.viewCourses")}
                </Link>
                <a className="btn btn-secondary" href="#try-it">
                  {t("home.tryPlayground")}
                </a>
              </div>
              <p className="home-note">{t("home.noSignupRequired")}</p>
            </div>

            <div className="home-visual">
              <LearningStudioCard t={t} />
            </div>
          </div>
        </section>

        <section className="home-how" aria-labelledby="home-how-title">
          <div className="home-how-inner">
            <h2 id="home-how-title">{t("home.howTitle")}</h2>
            <ol className="home-steps">
              {STEPS.map((step, index) => (
                <li key={step} className="home-step">
                  <span className="home-step-number" aria-hidden="true">{index + 1}</span>
                  <h3>{t(`home.${step}.title`)}</h3>
                  <p>{t(`home.${step}.text`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="home-playground" id="try-it" aria-labelledby="home-playground-title">
          <div className="home-playground-inner">
            <p className="home-section-eyebrow">{t("home.noSignupRequired")}</p>
            <h2 id="home-playground-title">{t("home.playgroundTitle")}</h2>
            <p className="home-playground-text">{t("home.playgroundText")}</p>

            <div className="home-tabs" role="tablist" aria-label={t("home.playgroundTitle")}>
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`home-tab-${tab.id}`}
                  className={`home-tab ${activeTab === tab.id ? "is-active" : ""}`}
                  aria-selected={activeTab === tab.id}
                  aria-controls={`home-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {t(tab.labelKey)}
                </button>
              ))}
            </div>

            {activeTab === "quiz" && (
              <div
                className="home-tab-panel"
                role="tabpanel"
                id="home-panel-quiz"
                aria-labelledby="home-tab-quiz"
              >
                <QuizPlayground t={t} />
              </div>
            )}

            {activeTab === "chess" && (
              <div
                className="home-tab-panel"
                role="tabpanel"
                id="home-panel-chess"
                aria-labelledby="home-tab-chess"
              >
                <p className="home-chess-intro">{t("home.chessIntro")}</p>
                <div className="home-chess-demo">
                  <ChessLessonBoard lessonId={demoLesson.id} />
                </div>
                <Link className="home-quiz-link" to="/courses?search=chess">
                  {t("home.quiz.viewCourses")} →
                </Link>
              </div>
            )}

            {activeTab === "cosmetics" && (
              <div
                className="home-tab-panel"
                role="tabpanel"
                id="home-panel-cosmetics"
                aria-labelledby="home-tab-cosmetics"
              >
                <p className="home-cosmetics-intro">{t("home.cosmeticsIntro")}</p>
                <CosmeticsPlayground t={t} />
              </div>
            )}
          </div>
        </section>

        <section className="home-chess-section" id="chess-demo" aria-labelledby="home-chess-section-title">
          <div className="home-chess-section-inner">
            <div className="home-chess-head">
              <div>
                <h2 id="home-chess-section-title">{t("chess.sectionTitle")}</h2>
                <p className="home-chess-subtitle">{t("chess.sectionSubtitle")}</p>
              </div>
              <Link className="home-quiz-link" to="/courses?search=chess">
                {t("home.quiz.viewCourses")} <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="home-chess-demo">
              <ChessLessonBoard lessonId={demoLesson.id} />
            </div>
          </div>
        </section>

        <section className="home-stats" id="about" aria-labelledby="home-stats-title">
          <div className="home-stats-container">
            <div className="home-stats-header">
              <p className="home-section-eyebrow">{t("home.statsEyebrow")}</p>
              <h2 id="home-stats-title">{t("home.statsAriaLabel")}</h2>
              <p className="home-stats-subtitle">{t("home.statsSubtitle")}</p>
            </div>
            <div className="home-stats-inner">
              <AnimatedStat
                key={`courses-${platformStats?.totalCourses ?? recentTotal ?? 0}`}
                icon="courses"
                target={platformStats?.totalCourses ?? recentTotal ?? 0}
                label={t("home.statsCoursesLabel")}
                note={t("home.statsNoteCourses")}
              />
              <AnimatedStat
                key={`students-${platformStats?.totalStudents ?? 0}`}
                icon="students"
                target={platformStats?.totalStudents ?? 0}
                label={t("home.statsStudentsLabel")}
                note={t("home.statsNoteStudents")}
              />
              <AnimatedStat
                key={`tracks-${recentCategories.length}`}
                icon="tracks"
                target={recentCategories.length}
                label={t("home.statsTracksLabel")}
                note={t("home.statsNoteTracks")}
              />
              <AnimatedStat
                icon="free"
                target={100}
                suffix="%"
                label={t("home.statsFreeLabel")}
                note={t("home.statsNoteFree")}
              />
            </div>
          </div>
        </section>

        <section className="home-stacks" aria-labelledby="home-stacks-title">
          <div className="home-stacks-inner">
            <div className="home-stacks-header">
              <h2 id="home-stacks-title">{t("home.stacksTitle")}</h2>
            </div>
            <div className="home-stacks-grid">
              {CARD_STACKS.map((stack) => {
                const isOpen = openStack === stack.id;
                const stackTitle = t(`home.stack.${stack.id}.title`);
                const stackSubtitle = t(`home.stack.${stack.id}.subtitle`);
                return (
                  <div
                    key={stack.id}
                    className={`home-stack${isOpen ? " is-open" : ""}`}
                  >
                    <button
                      type="button"
                      className="home-stack-deck"
                      aria-expanded={isOpen}
                      aria-label={stackTitle}
                      onClick={() => setOpenStack(isOpen ? null : stack.id)}
                    >
                      {stack.cards.map((card, cardIdx) => (
                        <div
                          key={card.title}
                          className={`home-stack-card home-stack-card--${cardIdx + 1}`}
                        >
                          <img src={card.image} alt="" loading="lazy" />
                          <div className="home-stack-card-body">
                            <span>{card.tag}</span>
                            <strong>{card.title}</strong>
                          </div>
                        </div>
                      ))}
                    </button>
                    <div className="home-stack-meta">
                      <h3>{stackTitle}</h3>
                      <p>{stackSubtitle}</p>
                      <span className="home-stack-hint">
                        {isOpen ? t("home.stacksCollapse") : t("home.stacksExpand")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="home-stacks-cta">
              <Link className="btn btn-primary" to="/create-account">
                {t("home.stacksCta")}
              </Link>
            </div>
          </div>
        </section>

        <section className="home-showcase" aria-labelledby="home-showcase-title">
          <div className="home-showcase-inner">
            <div className="home-showcase-head">
              <p className="home-section-eyebrow">{t("home.showcaseEyebrow")}</p>
              <h2 id="home-showcase-title">{t("home.showcaseTitle")}</h2>
            </div>
            <div className="home-showcase-tabs" role="tablist" aria-label={t("home.showcaseTitle")}>
              {SHOWCASE_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={showcaseMode === mode.id}
                  className={`home-showcase-tab${showcaseMode === mode.id ? " is-active" : ""}`}
                  onClick={() => setShowcaseMode(mode.id)}
                >
                  {t(`home.showcase.${mode.id}.label`)}
                </button>
              ))}
            </div>
            {(() => {
              const active = SHOWCASE_MODES.find((m) => m.id === showcaseMode) || SHOWCASE_MODES[0];
              const activeLabel = t(`home.showcase.${active.id}.label`);
              const activeHeading = t(`home.showcase.${active.id}.heading`);
              const activeDesc = t(`home.showcase.${active.id}.desc`);
              return (
                <div className="home-showcase-panel" role="tabpanel">
                  <div className="home-showcase-copy">
                    <h3>{activeHeading}</h3>
                    <p>{activeDesc}</p>
                    <ul className="home-showcase-points">
                      {active.points.map((pt) => (
                        <li key={pt}>{t(`home.showcase.${active.id}.${pt}`)}</li>
                      ))}
                    </ul>
                    <Link className="btn btn-primary" to={active.route}>
                      {t("home.showcaseCta")}
                    </Link>
                  </div>
                  <div className="home-showcase-preview" aria-hidden="true">
                    <div className="home-showcase-window">
                      <div className="home-showcase-bar">
                        <span /><span /><span />
                      </div>
                      <div className="home-showcase-body">
                        <p className="home-showcase-tag">{activeLabel}</p>
                        <strong>{activeHeading}</strong>
                        <div className="home-showcase-bars">
                          {active.points.map((pt) => (
                            <div key={pt} className="home-showcase-row">
                              <span>{t(`home.showcase.${active.id}.${pt}`)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>

        <section className="home-recent-courses" aria-labelledby="home-recent-title">
          <div className="home-recent-inner">
            <div className="home-recent-head">
              <div>
                <p className="home-section-eyebrow">{t("home.recentEyebrow")}</p>
                <h2 id="home-recent-title">{t("home.recentTitle")}</h2>
              </div>
              <Link className="btn btn-secondary" to="/courses">
                {t("home.recentAll")}
              </Link>
            </div>
            {recentLoading && <p className="home-recent-state" role="status">{t("home.recentLoading")}</p>}
            {!recentLoading && recentError && (
              <p className="home-recent-state is-error" role="alert">
                {recentError === "__default__" ? t("home.recentError") : recentError}
              </p>
            )}
            {!recentLoading && !recentError && recentCourses.length === 0 && (
              <p className="home-recent-state">{t("home.recentEmpty")}</p>
            )}
            {!recentLoading && !recentError && recentCourses.length > 0 && (
              <div className="home-recent-grid">
                {recentCourses.slice(0, 3).map((course) => (
                  <CourseCard key={course._id || course.id} course={course} />
                ))}
              </div>
            )}
          </div>
        </section>

        {recentCategories.length > 0 && (
          <section className="home-categories-explorer" aria-labelledby="home-categories-title">
            <div className="home-categories-inner">
              <div className="home-categories-head">
                <div>
                  <p className="home-section-eyebrow">{t("home.categoriesEyebrow")}</p>
                  <h2 id="home-categories-title">{t("home.categoriesTitle")}</h2>
                  <p className="home-categories-subtitle">{t("home.categoriesSubtitle")}</p>
                </div>
                <Link className="btn btn-secondary" to="/courses">
                  {t("home.categoriesViewAll")}
                </Link>
              </div>
              <div className="home-categories-tiles">
                {recentCategories.map((cat) => {
                  const totalForCat = categoryCounts[cat] ?? recentCourses.filter((c) => c.category === cat).length;
                  return (
                    <Link
                      key={cat}
                      className="home-category-tile"
                      to={`/courses?category=${encodeURIComponent(cat)}`}
                    >
                      <div className="home-category-top">
                        <span className="home-category-icon" aria-hidden="true">
                          <DirectionIcon category={cat} />
                        </span>
                        {totalForCat > 0 && (
                          <span className="home-category-count">
                            {t("home.categoriesCourseCount", { count: totalForCat })}
                          </span>
                        )}
                      </div>
                      <h3 className="home-category-name">
                        {getLocalizedCourseCategory({ category: cat }, t)}
                      </h3>
                      <span className="home-category-link">
                        <span>{t("home.categoriesExplore")}</span>
                        <span className="home-category-arrow" aria-hidden="true">→</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <section className="home-role-switcher" aria-labelledby="home-role-title">
          <div className="home-role-inner">
            <div className="home-role-head">
              <p className="home-section-eyebrow">{t("home.rolesEyebrow")}</p>
              <h2 id="home-role-title">{t("home.rolesTitle")}</h2>
              <div className="home-role-toggle" role="tablist" aria-label={t("home.rolesTitle")}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleView === "student"}
                  className={roleView === "student" ? "is-active" : ""}
                  onClick={() => setRoleView("student")}
                >
                  {t("home.rolesStudent")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleView === "teacher"}
                  className={roleView === "teacher" ? "is-active" : ""}
                  onClick={() => setRoleView("teacher")}
                >
                  {t("home.rolesTeacher")}
                </button>
              </div>
            </div>
            <div className="home-role-card">
              <h3>{t(`home.roles.${roleView}.title`)}</h3>
              <ul>
                {["p1", "p2", "p3", "p4"].map((pt) => (
                  <li key={pt}>{t(`home.roles.${roleView}.${pt}`)}</li>
                ))}
              </ul>
              <Link className="btn btn-primary" to="/create-account">
                {t(`home.roles.${roleView}.cta`)}
              </Link>
            </div>
          </div>
        </section>

        <section
          ref={faqSectionRef}
          className={`home-faq${faqVisible ? " is-visible" : ""}`}
          aria-labelledby="home-faq-title"
        >
          <div className="home-faq-inner home-faq-split">
            <div className="home-faq-intro">
              <p className="home-section-eyebrow">FAQ</p>
              <h2 id="home-faq-title">{t("home.faqTitle")}</h2>
              <div className="home-faq-actions">
                <button
                  type="button"
                  className="home-faq-toggle-all"
                  onClick={toggleAllFaqs}
                >
                  <span className="home-faq-toggle-dot" aria-hidden="true" />
                  <span>{allFaqsOpen ? t("home.faqCollapseAll") : t("home.faqExpandAll")}</span>
                  <span className="home-faq-count">
                    {openFaqs.size}/{FAQ_ITEMS.length}
                  </span>
                </button>
              </div>
            </div>
            <div className="home-faq-list">
              {FAQ_ITEMS.map((item, index) => {
                const isOpen = openFaqs.has(item);
                return (
                  <div
                    key={item}
                    style={{ "--faq-index": index }}
                    className={`home-faq-item${isOpen ? " is-open" : ""}`}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
                      e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
                    }}
                  >
                    <button
                      ref={(el) => {
                        faqTriggerRefs.current[index] = el;
                      }}
                      type="button"
                      className="home-faq-trigger"
                      aria-expanded={isOpen}
                      onClick={() => toggleFaq(item)}
                      onKeyDown={(e) => handleFaqKeyDown(e, index)}
                    >
                      <span className="home-faq-question">{t(`home.faq.${item}.q`)}</span>
                      <span className="home-faq-chevron" aria-hidden="true">
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                          <path
                            className="home-faq-bar-h"
                            d="M2.5 7H11.5"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                          />
                          <path
                            className="home-faq-bar-v"
                            d="M7 2.5V11.5"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                          />
                        </svg>
                      </span>
                    </button>
                    <div className="home-faq-drawer">
                      <div className="home-faq-drawer-inner">
                        <p>{t(`home.faq.${item}.a`)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="home-final-cta" id="contact">
          <div className="home-final-cta-panel">
            <div className="home-final-cta-copy">
              <p className="home-section-eyebrow">{t("home.finalEyebrow")}</p>
              <h2>{t("home.finalTitle")}</h2>
              <p>{t("home.finalText")}</p>
              <div className="home-final-cta-actions">
                <Link className="btn btn-primary" to="/create-account">
                  {t("nav.getStarted")}
                </Link>
                <Link className="btn btn-secondary" to="/courses">
                  {t("home.finalSecondary")}
                </Link>
              </div>
            </div>
            <ul className="home-final-cta-features">
              {["home.finalFeature1", "home.finalFeature2", "home.finalFeature3"].map((key) => (
                <li key={key}>
                  <span className="home-final-check" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m3 8.5 3.2 3.2L13 5" />
                    </svg>
                  </span>
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-footer-inner">
          <Link className="navbar-logo" to="/">
            Academia<span className="navbar-logo-dot" aria-hidden="true">.</span>
          </Link>
          <nav className="home-footer-links" aria-label={t("footer.navigation")}>
            <Link to="/courses">{t("nav.courses")}</Link>
            <Link to="/leaderboard">{t("nav.leaderboard")}</Link>
            <Link to="/how-sparks-work">{t("nav.howSparks")}</Link>
            <Link to="/#try-it">{t("home.playgroundTitle")}</Link>
            <Link to="/#about">{t("nav.about")}</Link>
            <Link to="/#contact">{t("nav.contact")}</Link>
            <Link to="/login">{t("nav.login")}</Link>
            <Link to="/create-account">{t("nav.register")}</Link>
          </nav>
          <span>© {new Date().getFullYear()} Academia</span>
        </div>
      </footer>
    </div>
  );
}

export default Home;
