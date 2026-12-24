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
  { id: "math", answer: 1, search: "math", topicNote: "Foizlarni hisoblash · Percentage calculation" },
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
  {
    id: "student",
    label: "O‘quvchi tajribasi",
    heading: "Tartibli o‘quvchi boshqaruv paneli",
    description: "Yozilgan kurslar, kunlik ketma-ketlik, Oltin (Sparks) va o‘zlashtirish ko‘rsatkichlari bir joyda.",
    points: ["Kurslarga tezkor yozilish", "Jonlar va Oltin tizimi", "Shaxsiy o‘quv tahlili"],
    route: "/dashboard",
  },
  {
    id: "teacher",
    label: "O‘qituvchi tajribasi",
    heading: "O‘qituvchilar uchun to‘liq boshqaruv",
    description: "Kurslaringizga yozilgan o‘quvchilarni kuzating, testlarni boshqaring va natijalarni tahlil qiling.",
    points: ["O‘quvchilar ro‘yxati va o‘sishi", "Test va e’lonlar boshqaruvi", "Kurslar statistikasi"],
    route: "/teacher/dashboard",
  },
  {
    id: "workspace",
    label: "O‘quv muhiti",
    heading: "Interaktiv dars va amaliyot oynasi",
    description: "Matnli darslar, kod muharriri, shaxmat taxtasi va muhokamalar yagona interfeysda.",
    points: ["Darslarni belgilash", "Kod va shaxmat mashqlari", "Dars bo‘yicha savol-javob"],
    route: "/courses",
  },
  {
    id: "quiz",
    label: "Test tizimi",
    heading: "Serverda tekshiriladigan testlar",
    description: "Vaqt chegarasi, urinishlar soni va natijalar tarixi bilan ishonchli baholash.",
    points: ["Yagona va ko‘p tanlovli savollar", "Avtomatik ball hisoblash", "Urinishlar tarixi"],
    route: "/quizzes",
  },
  {
    id: "studio",
    label: "Kurs studiyasi",
    heading: "Modullar va darslar konstruktori",
    description: "Kurs ma’lumotlari, modullar tartibi va nashr holatini qulay boshqaring.",
    points: ["Modullar va darslarni tartiblash", "Qoralama va nashr rejimi", "Jonli ko‘rish (Preview)"],
    route: "/manage/courses",
  },
];

const FAQ_ITEMS = ["free", "languages", "lives", "rank", "certificates"];
const STUDIO_TRACKS = ["languages", "math", "chess", "it"];
const CARD_STACKS = [
  {
    id: "tech",
    title: "Dasturlash va IT",
    subtitle: "Veb, Python va zamonaviy interfeyslar",
    cards: [
      { title: "HTML, CSS va JS", tag: "Veb", image: "/images/course-covers/web.jpg", link: "/courses?search=web" },
      { title: "Python va tahlil", tag: "Data", image: "/images/course-covers/data.jpg", link: "/courses?search=python" },
      { title: "UI/UX dizayn", tag: "Dizayn", image: "/images/course-covers/design.jpg", link: "/courses?search=design" },
    ],
  },
  {
    id: "logic",
    title: "Mantiq va strategiya",
    subtitle: "Shaxmat, matematika va tahliliy fikrlash",
    cards: [
      { title: "Shaxmat taktikasi", tag: "Shaxmat", image: "/images/course-covers/chess.jpg", link: "/courses?search=chess" },
      { title: "Amaliy matematika", tag: "Matematika", image: "/images/course-covers/math.jpg", link: "/courses?search=math" },
      { title: "Ma’lumotlar mantiqi", tag: "Data", image: "/images/course-covers/data.jpg", link: "/courses?search=python" },
    ],
  },
  {
    id: "languages",
    title: "Tillar va ijod",
    subtitle: "Muloqot, dizayn va kundalik ko‘nikmalar",
    cards: [
      { title: "Ingliz tili", tag: "Tillar", image: "/images/course-covers/languages.jpg", link: "/courses?search=language" },
      { title: "Vizual dizayn", tag: "Dizayn", image: "/images/course-covers/design.jpg", link: "/courses?search=design" },
      { title: "Veb loyihalar", tag: "Veb", image: "/images/course-covers/web.jpg", link: "/courses?search=web" },
    ],
  },
];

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
          <span>{t("home.studioProgressLabel")}</span>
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

function AnimatedStat({ target, suffix = "", label, delay = 0 }) {
  const [started, setStarted] = useState(false);
  const [count, setCount] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || started) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [started]);

  useEffect(() => {
    if (!started) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frameId = window.requestAnimationFrame(() => setCount(target));
      return () => window.cancelAnimationFrame(frameId);
    }

    let frameId = 0;
    const timeoutId = window.setTimeout(() => {
      const duration = 2100;
      const startTime = performance.now();
      const tick = (now) => {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 4);
        setCount(Math.round(eased * target));
        if (progress < 1) frameId = window.requestAnimationFrame(tick);
        else setCount(target);
      };
      frameId = window.requestAnimationFrame(tick);
    }, delay);

    return () => {
      window.clearTimeout(timeoutId);
      window.cancelAnimationFrame(frameId);
    };
  }, [started, target, delay]);

  const formattedCount = new Intl.NumberFormat().format(count);
  const formattedTarget = new Intl.NumberFormat().format(target);

  return (
    <div className="home-stat-card" ref={ref}>
      <strong className="home-stat-value" aria-label={`${formattedTarget}${suffix}`}>
        <span aria-hidden="true">{formattedCount}</span>
        {suffix && <span className="home-stat-affix" aria-hidden="true">{suffix}</span>}
      </strong>
      <span className="home-stat-label">{label}</span>
    </div>
  );
}

function Home() {
  const { t } = usePreferences();
  const [openFaqs, setOpenFaqs] = useState(() => new Set());
  const [faqVisible, setFaqVisible] = useState(false);
  const [showcaseMode, setShowcaseMode] = useState("student");
  const [roleView, setRoleView] = useState("student");
  const [recentCourses, setRecentCourses] = useState([]);
  const [recentCategories, setRecentCategories] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState("");
  const [platformStats, setPlatformStats] = useState(null);
  const faqSectionRef = useRef(null);
  const faqTriggerRefs = useRef([]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setRecentLoading(true);
    setRecentError("");
    Promise.allSettled([
      getCoursesCatalog({ sort: "newest", limit: 6 }, controller.signal),
      getPlatformStats(controller.signal),
    ]).then(([catalogRes, statsRes]) => {
      if (!active) return;
      if (catalogRes.status === "fulfilled") {
        setRecentCourses(catalogRes.value.courses || []);
        setRecentCategories(catalogRes.value.categories || []);
      } else if (catalogRes.reason?.name !== "AbortError") {
        setRecentError(catalogRes.reason?.message || "Kurslarni yuklab bo‘lmadi.");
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
            <p className="home-section-eyebrow">{t("home.tabChess")}</p>
            <h2 id="home-chess-section-title">{t("home.chessIntro")}</h2>
            <div className="home-chess-demo">
              <ChessLessonBoard lessonId={demoLesson.id} />
            </div>
            <Link className="home-quiz-link" to="/courses?search=chess">
              {t("home.quiz.viewCourses")} →
            </Link>
          </div>
        </section>

        <section className="home-stats" id="about" aria-labelledby="home-stats-title">
          <div className="home-stats-header">
            <h2 id="home-stats-title">{t("home.statsAriaLabel")}</h2>
            <p className="home-stats-subtitle">{t("home.statsSubtitle")}</p>
          </div>
          <div className="home-stats-inner">
            <AnimatedStat
              target={platformStats?.totalCourses ?? recentCourses.length}
              label={t("home.statsCoursesLabel")}
              delay={0}
            />
            <AnimatedStat
              target={platformStats?.totalStudents ?? 0}
              label={t("home.statsTracksLabel")}
              delay={180}
            />
            <AnimatedStat
              target={platformStats?.totalEnrollments ?? 0}
              label={t("home.statsEnrollmentsLabel")}
              delay={360}
            />
          </div>
          <div className="home-stats-cta">
            <Link className="btn btn-primary" to="/create-account">
              {t("nav.getStarted")}
            </Link>
          </div>
        </section>

        <section className="home-stacks" aria-labelledby="home-stacks-title">
          <div className="home-stacks-inner">
            <div className="home-stacks-header">
              <h2 id="home-stacks-title">Uchta asosiy to‘plamni ochib ko‘ring</h2>
            </div>
            <div className="home-stacks-grid">
              {CARD_STACKS.map((stack) => {
                const isOpen = openStack === stack.id;
                return (
                  <div
                    key={stack.id}
                    className={`home-stack${isOpen ? " is-open" : ""}`}
                  >
                    <button
                      type="button"
                      className="home-stack-deck"
                      aria-expanded={isOpen}
                      aria-label={`${stack.title} — ${isOpen ? "yopish" : "yoyish"}`}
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
                      <h3>{stack.title}</h3>
                      <p>{stack.subtitle}</p>
                      <span className="home-stack-hint">
                        {isOpen ? "Yig‘ish uchun bosing ↑" : "Yoyish uchun bosing ↓"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="home-stacks-cta">
              <Link className="btn btn-primary" to="/create-account">
                Check out
              </Link>
            </div>
          </div>
        </section>

        <section className="home-showcase" aria-labelledby="home-showcase-title">
          <div className="home-showcase-inner">
            <div className="home-showcase-head">
              <p className="home-section-eyebrow">Platforma</p>
              <h2 id="home-showcase-title">Academia ichidan ko‘rinish</h2>
            </div>
            <div className="home-showcase-tabs" role="tablist" aria-label="Platforma bo‘limlari">
              {SHOWCASE_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={showcaseMode === mode.id}
                  className={`home-showcase-tab${showcaseMode === mode.id ? " is-active" : ""}`}
                  onClick={() => setShowcaseMode(mode.id)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            {(() => {
              const active = SHOWCASE_MODES.find((m) => m.id === showcaseMode) || SHOWCASE_MODES[0];
              return (
                <div className="home-showcase-panel" role="tabpanel">
                  <div className="home-showcase-copy">
                    <h3>{active.heading}</h3>
                    <p>{active.description}</p>
                    <ul className="home-showcase-points">
                      {active.points.map((pt) => <li key={pt}>{pt}</li>)}
                    </ul>
                    <Link className="btn btn-primary" to={active.route}>
                      Ko‘rib chiqish
                    </Link>
                  </div>
                  <div className="home-showcase-preview" aria-hidden="true">
                    <div className="home-showcase-window">
                      <div className="home-showcase-bar">
                        <span /><span /><span />
                      </div>
                      <div className="home-showcase-body">
                        <p className="home-showcase-tag">{active.label}</p>
                        <strong>{active.heading}</strong>
                        <div className="home-showcase-bars">
                          {active.points.map((pt) => (
                            <div key={pt} className="home-showcase-row">
                              <span>{pt}</span>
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
                <p className="home-section-eyebrow">Katalog</p>
                <h2 id="home-recent-title">Yangi qo‘shilgan kurslar</h2>
              </div>
              <Link className="btn btn-secondary" to="/courses">
                Barcha kurslar
              </Link>
            </div>
            {recentLoading && <p className="home-recent-state" role="status">Kurslar yuklanmoqda...</p>}
            {!recentLoading && recentError && (
              <p className="home-recent-state is-error" role="alert">{recentError}</p>
            )}
            {!recentLoading && !recentError && recentCourses.length === 0 && (
              <p className="home-recent-state">Hozircha nashr qilingan kurslar yo‘q.</p>
            )}
            {!recentLoading && !recentError && recentCourses.length > 0 && (
              <div className="home-recent-grid">
                {recentCourses.slice(0, 4).map((course) => (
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
                <p className="home-section-eyebrow">Yo‘nalishlar</p>
                <h2 id="home-categories-title">O‘rganish yo‘nalishini tanlang</h2>
              </div>
              <div className="home-categories-tiles">
                {recentCategories.map((cat) => {
                  const count = recentCourses.filter((c) => c.category === cat).length;
                  return (
                    <Link
                      key={cat}
                      className="home-category-tile"
                      to={`/courses?category=${encodeURIComponent(cat)}`}
                    >
                      <span className="home-category-name">{getLocalizedCourseCategory({ category: cat }, t)}</span>
                      {count > 0 && <span className="home-category-count">{count} kurs</span>}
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
              <p className="home-section-eyebrow">Rollar</p>
              <h2 id="home-role-title">O‘quvchi va o‘qituvchi imkoniyatlari</h2>
              <div className="home-role-toggle" role="tablist" aria-label="Foydalanuvchi roli">
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleView === "student"}
                  className={roleView === "student" ? "is-active" : ""}
                  onClick={() => setRoleView("student")}
                >
                  O‘quvchi
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleView === "teacher"}
                  className={roleView === "teacher" ? "is-active" : ""}
                  onClick={() => setRoleView("teacher")}
                >
                  O‘qituvchi
                </button>
              </div>
            </div>
            <div className="home-role-card">
              {roleView === "student" ? (
                <>
                  <h3>O‘quvchi uchun</h3>
                  <ul>
                    <li>Kurslarga yozilish va darslarni bosqichma-bosqich o‘zlashtirish</li>
                    <li>Interaktiv o‘quv muhiti (kod, shaxmat, matn)</li>
                    <li>Serverda tekshiriladigan testlar va urinishlar tarixi</li>
                    <li>Shaxsiy o‘quv tahlili va yutuqlar</li>
                  </ul>
                  <Link className="btn btn-primary" to="/create-account">O‘quvchi sifatida boshlash</Link>
                </>
              ) : (
                <>
                  <h3>O‘qituvchi uchun</h3>
                  <ul>
                    <li>Kurslar studiyasi: modullar va darslarni yaratish hamda tartiblash</li>
                    <li>O‘quvchilar ro‘yxati va ularning o‘sishini kuzatish</li>
                    <li>Testlar konstruktori: savollar, ballar va vaqt chegarasi</li>
                    <li>Nashr holatini (qoralama / nashr) boshqarish</li>
                  </ul>
                  <Link className="btn btn-primary" to="/create-account">O‘qituvchi sifatida boshlash</Link>
                </>
              )}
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
                  <span>{allFaqsOpen ? "Barchasini yopish" : "Barchasini ochish"}</span>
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
          <div className="home-final-cta-inner">
            <h2>{t("home.finalTitle")}</h2>
            <p>{t("home.finalText")}</p>
            <Link className="btn btn-primary" to="/create-account">
              {t("nav.getStarted")}
            </Link>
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
