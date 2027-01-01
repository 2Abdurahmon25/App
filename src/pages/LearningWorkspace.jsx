import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import SafeMarkdown from "../components/SafeMarkdown.jsx";
import ChessLessonBoard from "../components/ChessLessonBoard.jsx";
import CodeSandbox from "../components/CodeSandbox.jsx";
import FlashcardDeck from "../components/FlashcardDeck.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import { getLocalizedCourseText } from "../utils/course.js";
import { getCourse } from "../api/courses.js";
import {
  createDiscussion,
  deleteDiscussion,
  deleteNote,
  getBookmarks,
  getCourseQuizzes,
  getDiscussions,
  getNotes,
  getQuiz,
  requestQuizHint,
  saveNote,
  startQuiz,
  submitQuiz,
  toggleBookmark,
} from "../api/learning.js";
import {
  getEnrollmentStatus,
  toggleLessonProgress,
} from "../api/enrollments.js";
import { getRewardsSummary } from "../api/rewards.js";
import { formatCourseDate } from "../utils/course.js";
import "./LearningWorkspace.css";

function findLesson(course, lessonId) {
  for (let moduleIndex = 0; moduleIndex < (course?.curriculum || []).length; moduleIndex += 1) {
    const lessons = course.curriculum[moduleIndex].lessons || [];
    const lessonIndex = lessons.findIndex((item) => String(item._id) === String(lessonId));
    if (lessonIndex >= 0) {
      return {
        lesson: lessons[lessonIndex],
        module: course.curriculum[moduleIndex],
        moduleIndex,
        lessonIndex,
      };
    }
  }
  return null;
}

function allLessons(course) {
  return (course?.curriculum || [])
    .flatMap((module) => module.lessons || [])
    .filter((lesson) => lesson.status !== "draft");
}

function getSafeExternalUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}

function getLessonVideo(videoUrl) {
  const href = getSafeExternalUrl(videoUrl);
  if (!href) return videoUrl ? { type: "invalid" } : null;
  const url = new URL(href);

  if (/\.(mp4|webm)$/i.test(url.pathname)) {
    return { type: "video", src: url.href };
  }

  if (url.protocol === "https:") {
    const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]);
    if (youtubeHosts.has(url.hostname)) {
      const videoId = url.hostname === "youtu.be"
        ? url.pathname.split("/").filter(Boolean)[0]
        : url.searchParams.get("v")
          || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
      if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) {
        return {
          type: "embed",
          src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`,
          title: "YouTube video player",
        };
      }
    }

    const vimeoHosts = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);
    if (vimeoHosts.has(url.hostname)) {
      const videoId = url.pathname.match(/\/(?:video\/)?(\d+)\/?$/)?.[1];
      if (videoId) {
        return {
          type: "embed",
          src: `https://player.vimeo.com/video/${videoId}`,
          title: "Vimeo video player",
        };
      }
    }
  }

  return { type: "link", href: url.href };
}

function LessonVideo({ videoUrl, t }) {
  const video = getLessonVideo(videoUrl);
  if (!video) return null;
  if (video.type === "invalid") {
    return <p className="lesson-video-note">{t("learning.invalidVideo")}</p>;
  }
  if (video.type === "video") {
    return (
      <video className="lesson-video-player" controls preload="metadata">
        <source src={video.src} />
        {t("learning.browserNoVideo")}
      </video>
    );
  }
  if (video.type === "embed") {
    return (
      <div className="lesson-video-frame">
        <iframe
          src={video.src}
          title={video.title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  return (
    <a className="lesson-video-link" href={video.href} target="_blank" rel="noopener noreferrer">
      {t("learning.videoNewWindow")}
    </a>
  );
}

function getDiscussionTree(discussions) {
  const nodes = discussions.map((item) => ({ ...item, replies: [] }));
  const byId = new Map(nodes.map((item) => [String(item._id), item]));
  const roots = [];
  for (const item of nodes) {
    const parent = item.parent ? byId.get(String(item.parent)) : null;
    if (parent) parent.replies.push(item);
    else roots.push(item);
  }
  return roots;
}

export default function LearningWorkspace() {
  const { courseId, lessonId, quizId } = useParams();
  const { request, user } = useAuth();
  const { language, t } = usePreferences();
  const navigate = useNavigate();
  const [actionError, setActionError] = useState("");
  const [courseData, setCourseData] = useState({
    courseId: "",
    status: "loading",
    course: null,
    error: "",
  });
  const [quizState, setQuizState] = useState({ key: "", status: "idle" });
  const [hintState, setHintState] = useState({ key: "", tokens: null, hints: {} });
  const [hintLoadingId, setHintLoadingId] = useState("");
  const [lessonData, setLessonData] = useState({
    key: "",
    discussion: [],
    notes: [],
    bookmarked: false,
  });
  const [discussionText, setDiscussionText] = useState("");
  const [replyTarget, setReplyTarget] = useState("");
  const [replyText, setReplyText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [activeNoteId, setActiveNoteId] = useState("");
  const [isSubmittingQuiz, setIsSubmittingQuiz] = useState(false);
  const [isUpdatingProgress, setIsUpdatingProgress] = useState(false);
  const [enrollmentData, setEnrollmentData] = useState({ key: "", status: "idle" });
  const [timerNowValue, setTimerNowValue] = useState(0);
  const [timerExpired, setTimerExpired] = useState(false);
  const timeoutHandledAttempt = useRef("");
  const timeoutAttemptCounted = useRef(false);
  const currentUserId = String(user?._id || user?.id || "");
  const enrollmentKey = `${courseId}:${currentUserId}`;
  const quizKey = `${enrollmentKey}:${quizId || ""}`;
  const lessonDataKey = `${enrollmentKey}:${lessonId || ""}`;
  const currentCourseData = courseData.courseId === courseId
    ? courseData
    : { status: "loading", course: null, error: "" };
  const course = currentCourseData.course;
  const loadError = currentCourseData.error;
  const currentEnrollmentData = enrollmentData.key === enrollmentKey
    ? enrollmentData
    : { status: user?.role === "student" && course ? "loading" : "idle" };
  const enrollmentStatus = currentEnrollmentData.status;
  const enrollment = currentEnrollmentData.enrollment || null;
  const courseQuizzes = currentEnrollmentData.courseQuizzes || [];
  const currentQuizData = quizState.key === quizKey
    ? quizState
    : { key: quizKey, status: quizId ? "loading" : "idle" };
  const {
    quiz,
    quizAttempt,
    activeAttempt,
    attempts = [],
    attemptsUsed = 0,
    canStartQuiz = false,
    limitReason = "",
    answers = [],
    quizReward = null,
  } = currentQuizData;
  const quizLoading = Boolean(quizId && canTakeQuiz && currentQuizData.status === "loading");
  const currentHintState = hintState.key === quizKey
    ? hintState
    : { key: quizKey, tokens: null, hints: {} };
  const { tokens: hintTokens, hints: questionHints } = currentHintState;
  const currentLessonData = lessonData.key === lessonDataKey
    ? lessonData
    : { key: lessonDataKey, discussion: [], notes: [], bookmarked: false };
  const { discussion, notes, bookmarked } = currentLessonData;
  const timerNow = timerNowValue
    || (activeAttempt?.startedAt ? new Date(activeAttempt.startedAt).getTime() : 0);

  const updateQuizData = useCallback((updater) => {
    setQuizState((current) => {
      const base = current.key === quizKey
        ? current
        : { key: quizKey, status: "ready", attempts: [], answers: [] };
      const next = typeof updater === "function" ? updater(base) : { ...base, ...updater };
      return { ...next, key: quizKey };
    });
  }, [quizKey]);

  const updateLessonData = useCallback((updater) => {
    setLessonData((current) => {
      const base = current.key === lessonDataKey
        ? current
        : { key: lessonDataKey, discussion: [], notes: [], bookmarked: false };
      return { ...updater(base), key: lessonDataKey };
    });
  }, [lessonDataKey]);

  useEffect(() => {
    let active = true;
    getCourse(courseId, request)
      .then((data) => {
        if (active) {
          setCourseData({ courseId, status: "ready", course: data, error: "" });
        }
      })
      .catch((requestError) => {
        if (active) {
          setCourseData({
            courseId,
            status: "error",
            course: null,
            error: requestError.message || t("learning.courseNotFound"),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [courseId, request, t]);

  useEffect(() => {
    if (user?.role !== "student" || !course) return undefined;

    let active = true;
    getEnrollmentStatus(request, courseId)
      .then(async (data) => {
        if (!active) return;
        if (!data.enrolled) {
          setEnrollmentData({
            key: enrollmentKey,
            status: "ready",
            enrollment: null,
            courseQuizzes: [],
          });
          return;
        }
        try {
          const quizzes = await getCourseQuizzes(request, courseId);
          if (active) {
            setEnrollmentData({
              key: enrollmentKey,
              status: "ready",
              enrollment: data.enrollment,
              courseQuizzes: quizzes.quizzes || [],
            });
          }
        } catch (requestError) {
          if (active) {
            setEnrollmentData({
              key: enrollmentKey,
              status: "ready",
              enrollment: data.enrollment,
              courseQuizzes: [],
            });
            setActionError(requestError.message);
          }
        }
      })
      .catch((requestError) => {
        if (active) {
          setEnrollmentData({
            key: enrollmentKey,
            status: "error",
            enrollment: null,
            courseQuizzes: [],
          });
          setActionError(requestError.message);
        }
      });
    return () => {
      active = false;
    };
  }, [course, courseId, enrollmentKey, request, user?.role]);

  const teacherId = String(course?.teacher?._id || course?.teacher || "");
  const isEnrolledStudent = user?.role === "student"
    && enrollmentStatus === "ready"
    && Boolean(enrollment);
  const isCourseOwner = user?.role === "teacher" && teacherId === currentUserId;
  const canDiscuss = Boolean(isEnrolledStudent || isCourseOwner || user?.role === "admin");
  const canTakeQuiz = Boolean(isEnrolledStudent);

  useEffect(() => {
    if (!course || !lessonId || !canDiscuss) return undefined;

    let active = true;
    const requests = [getDiscussions(request, courseId, lessonId)];
    if (isEnrolledStudent) {
      requests.push(getNotes(request, courseId), getBookmarks(request));
    }
    Promise.all(requests)
      .then(([discussionData, noteData, bookmarkData]) => {
        if (!active) return;
        setLessonData({
          key: lessonDataKey,
          discussion: discussionData.discussions || [],
          notes: isEnrolledStudent
            ? (noteData?.notes || []).filter((note) => String(note.lesson) === String(lessonId))
            : [],
          bookmarked: isEnrolledStudent && (bookmarkData?.bookmarks || []).some(
            (bookmark) => String(bookmark.lesson) === String(lessonId),
          ),
        });
      })
      .catch((requestError) => {
        if (active) setActionError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [canDiscuss, course, courseId, isEnrolledStudent, lessonDataKey, lessonId, request]);

  useEffect(() => {
    if (!quizId || !canTakeQuiz) return undefined;
    let active = true;

    function applyQuizDetails(data) {
      setQuizState({
        key: quizKey,
        status: "ready",
        quiz: data.quiz,
        quizAttempt: null,
        attempts: data.attempts || [],
        attemptsUsed: data.attemptsUsed || 0,
        canStartQuiz: data.canStart !== false,
        limitReason: data.limitReason || "",
        activeAttempt: data.activeAttempt || null,
        answers: data.quiz.questions.map(() => null),
      });
      setActionError("");
      setTimerExpired(false);
      setTimerNowValue(Date.now());
    }

    async function loadQuiz() {
      try {
        const data = await getQuiz(request, courseId, quizId);
        if (!active) return;
        applyQuizDetails(data);
        getRewardsSummary(request)
          .then((summary) => {
            if (active) {
              setHintState((current) => ({
                key: quizKey,
                tokens: summary?.hintTokens ?? 0,
                hints: current.key === quizKey ? current.hints : {},
              }));
            }
          })
          .catch(() => {
            if (active) setHintState({ key: quizKey, tokens: 0, hints: {} });
          });
        if (data.activeAttempt || data.canStart === false) return;
        try {
          const started = await startQuiz(request, courseId, quizId);
          if (!active) return;
          setQuizState((current) => current.key === quizKey
            ? { ...current, activeAttempt: started.activeAttempt }
            : current);
        } catch (startError) {
          if (startError.status !== 409) throw startError;
          const refreshed = await getQuiz(request, courseId, quizId);
          if (!active) return;
          applyQuizDetails(refreshed);
          if (!refreshed.activeAttempt) {
            setQuizState((current) => current.key === quizKey
              ? {
                  ...current,
                  canStartQuiz: false,
                  limitReason: refreshed.limitReason || "attemptConflict",
                }
              : current);
          }
        }
      } catch (requestError) {
        if (active) {
          setQuizState({ key: quizKey, status: "error" });
          setActionError(requestError.message);
        }
      }
    }

    loadQuiz();
    return () => {
      active = false;
    };
  }, [canTakeQuiz, courseId, quizId, quizKey, request]);

  const lessonInfo = useMemo(
    () => course ? findLesson(course, lessonId) : null,
    [course, lessonId],
  );
  const lessonList = useMemo(() => allLessons(course), [course]);
  const lessonIndex = lessonList.findIndex((item) => String(item._id) === String(lessonId));
  const previousLesson = lessonIndex > 0 ? lessonList[lessonIndex - 1] : null;
  const nextLesson = lessonIndex >= 0 && lessonIndex < lessonList.length - 1
    ? lessonList[lessonIndex + 1]
    : null;
  const completedLessons = new Set((enrollment?.completedLessons || []).map(String));
  const discussionTree = useMemo(() => getDiscussionTree(discussion), [discussion]);
  const activeAttemptId = String(activeAttempt?.id || activeAttempt?._id || "");
  const deadline = activeAttempt?.startedAt && quiz?.timeLimitMinutes
    ? new Date(activeAttempt.startedAt).getTime() + quiz.timeLimitMinutes * 60_000
    : null;
  const remainingSeconds = deadline == null
    ? null
    : Math.max(0, Math.ceil((deadline - timerNow) / 1000));
  const timerText = remainingSeconds == null
    ? ""
    : `${String(Math.floor(remainingSeconds / 60)).padStart(2, "0")}:${String(remainingSeconds % 60).padStart(2, "0")}`;
  const hasUnansweredQuestion = Boolean(quiz?.questions?.some((question, index) => {
    const answer = answers[index];
    return question.type === "multiple"
      ? !Array.isArray(answer) || answer.length === 0
      : answer === null || answer === undefined;
  }));
  const canRetakeAfterTimeout = Boolean(
    quiz?.allowRetry
    && attemptsUsed + 1 < quiz.maxAttempts,
  );

  const handleUseHint = useCallback(async (questionId) => {
    if (!questionId || questionHints[questionId]) return;
    setActionError("");
    setHintLoadingId(questionId);
    try {
      const data = await requestQuizHint(request, courseId, quizId, questionId);
      setHintState((current) => {
        const base = current.key === quizKey ? current : { key: quizKey, tokens: hintTokens, hints: {} };
        return {
          key: quizKey,
          tokens: data.hintTokens,
          hints: { ...base.hints, [questionId]: data.hint },
        };
      });
    } catch (hintError) {
      if (hintError.code === "INSUFFICIENT_HINT_TOKENS") {
        setHintState((current) => ({
          key: quizKey,
          tokens: 0,
          hints: current.key === quizKey ? current.hints : {},
        }));
      } else {
        setActionError(hintError.message);
      }
    } finally {
      setHintLoadingId("");
    }
  }, [courseId, hintTokens, quizId, quizKey, questionHints, request]);

  const handleSubmitQuiz = useCallback(async () => {
    if (isSubmittingQuiz) return;
    if (!quiz || hasUnansweredQuestion) {
      setActionError(t("learning.answerAll"));
      return;
    }

    setActionError("");
    setIsSubmittingQuiz(true);
    try {
      const data = await submitQuiz(request, courseId, quizId, answers);
      const nextAttemptsUsed = attemptsUsed + 1;
      const mayRetry = quiz.allowRetry && nextAttemptsUsed < quiz.maxAttempts;
      updateQuizData((current) => ({
        ...current,
        quizAttempt: data.attempt,
        quizReward: {
          livesRemaining: data.livesRemaining ?? data.attempt?.livesRemaining,
          mistakesCount: data.mistakesCount ?? data.attempt?.mistakesCount,
          sparksAwarded: data.sparksAwarded ?? data.attempt?.sparksAwarded,
          rewardDelta: data.rewardDelta,
          sparksBalance: data.sparksBalance,
          sparksEarnedTotal: data.sparksEarnedTotal,
          streakCurrent: data.streakCurrent,
          streakBest: data.streakBest,
          streakFreezeConsumed: data.streakFreezeConsumed === true,
          newlyUnlockedBadges: data.newlyUnlockedBadges || [],
        },
        attempts: [data.attempt, ...(current.attempts || [])],
        attemptsUsed: nextAttemptsUsed,
        activeAttempt: null,
        canStartQuiz: mayRetry,
        limitReason: mayRetry ? "" : quiz.allowRetry ? "maxAttempts" : "retryDisabled",
      }));
      setTimerExpired(false);
      timeoutAttemptCounted.current = false;
    } catch (requestError) {
      if (requestError.status === 410) {
        updateQuizData((current) => {
          if (timeoutAttemptCounted.current) {
            return { ...current, activeAttempt: null };
          }
          timeoutAttemptCounted.current = true;
          return {
            ...current,
            activeAttempt: null,
            attemptsUsed: current.attemptsUsed + 1,
            canStartQuiz: canRetakeAfterTimeout,
            limitReason: canRetakeAfterTimeout ? "" : "maxAttempts",
          };
        });
        setTimerExpired(true);
      } else {
        setActionError(requestError.message);
      }
    } finally {
      setIsSubmittingQuiz(false);
    }
  }, [
    answers,
    attemptsUsed,
    canRetakeAfterTimeout,
    courseId,
    hasUnansweredQuestion,
    isSubmittingQuiz,
    quiz,
    quizId,
    request,
    t,
    updateQuizData,
  ]);

  useEffect(() => {
    if (!activeAttemptId || deadline == null) return undefined;
    function tick() {
      const now = Date.now();
      setTimerNowValue(now);
      if (now < deadline || timeoutHandledAttempt.current === activeAttemptId) return;
      timeoutHandledAttempt.current = activeAttemptId;
      if (hasUnansweredQuestion) {
        updateQuizData((current) => {
          if (timeoutAttemptCounted.current) {
            return { ...current, activeAttempt: null };
          }
          timeoutAttemptCounted.current = true;
          return {
            ...current,
            activeAttempt: null,
            attemptsUsed: current.attemptsUsed + 1,
            canStartQuiz: canRetakeAfterTimeout,
            limitReason: canRetakeAfterTimeout ? "" : "maxAttempts",
          };
        });
        setTimerExpired(true);
      } else {
        handleSubmitQuiz();
      }
    }

    const firstTick = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(firstTick);
      window.clearInterval(interval);
    };
  }, [
    activeAttemptId,
    canRetakeAfterTimeout,
    deadline,
    handleSubmitQuiz,
    hasUnansweredQuestion,
    updateQuizData,
  ]);

  function handleQuizAnswer(questionIndex, question, optionIndex, booleanAnswer) {
    updateQuizData((current) => ({
      ...current,
      answers: current.answers.map((item, index) => {
        if (index !== questionIndex) return item;
        if (typeof booleanAnswer === "boolean") return booleanAnswer;
        if (question.type === "multiple") {
          const selected = Array.isArray(item) ? [...item] : [];
          return selected.includes(optionIndex)
            ? selected.filter((value) => value !== optionIndex)
            : [...selected, optionIndex];
        }
        return optionIndex;
      }),
    }));
    setActionError("");
  }

  async function handleStartAttempt() {
    if (!canStartQuiz || !quiz) return;
    setActionError("");
    try {
      const data = await startQuiz(request, courseId, quizId);
      updateQuizData((current) => ({
        ...current,
        activeAttempt: data.activeAttempt,
        answers: quiz.questions.map(() => null),
        quizAttempt: null,
        canStartQuiz: false,
      }));
      setTimerExpired(false);
      timeoutAttemptCounted.current = false;
      if (timeoutHandledAttempt.current === activeAttemptId) {
        timeoutHandledAttempt.current = "";
      }
    } catch (requestError) {
      if (requestError.status === 409) {
        try {
          const refreshed = await getQuiz(request, courseId, quizId);
          updateQuizData((current) => ({
            ...current,
            attempts: refreshed.attempts || [],
            attemptsUsed: refreshed.attemptsUsed || 0,
            activeAttempt: refreshed.activeAttempt || null,
            canStartQuiz: refreshed.canStart === true,
            limitReason: refreshed.limitReason || "attemptConflict",
          }));
        } catch (refreshError) {
          setActionError(refreshError.message);
        }
      } else {
        setActionError(requestError.message);
      }
    }
  }

  async function handlePostDiscussion(parentId = "") {
    const body = parentId ? replyText : discussionText;
    if (!body.trim()) return;
    try {
      const data = await createDiscussion(request, courseId, lessonId, body, parentId);
      updateLessonData((current) => ({
        ...current,
        discussion: [...current.discussion, data.discussion],
      }));
      setDiscussionText("");
      setReplyText("");
      setReplyTarget("");
      setActionError("");
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  async function handleDeleteDiscussion(discussionId) {
    if (!window.confirm(t("learning.deleteDiscussionConfirm"))) return;
    try {
      await deleteDiscussion(request, courseId, discussionId);
      updateLessonData((current) => {
        const items = current.discussion;
        const removedIds = new Set([String(discussionId)]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const item of items) {
            if (item.parent && removedIds.has(String(item.parent)) && !removedIds.has(String(item._id))) {
              removedIds.add(String(item._id));
              changed = true;
            }
          }
        }
        return {
          ...current,
          discussion: items.filter((item) => !removedIds.has(String(item._id))),
        };
      });
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  async function handleSaveNote() {
    if (!noteText.trim()) return;
    try {
      const data = await saveNote(request, courseId, lessonId, noteText, activeNoteId);
      updateLessonData((current) => ({
        ...current,
        notes: activeNoteId
          ? current.notes.map((item) => String(item._id) === activeNoteId ? data.note : item)
          : [data.note, ...current.notes],
      }));
      setNoteText("");
      setActiveNoteId("");
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  async function handleDeleteNote(noteId) {
    if (!window.confirm(t("learning.deleteNoteConfirm"))) return;
    try {
      await deleteNote(request, courseId, noteId);
      updateLessonData((current) => ({
        ...current,
        notes: current.notes.filter((item) => String(item._id) !== String(noteId)),
      }));
      if (activeNoteId === noteId) {
        setActiveNoteId("");
        setNoteText("");
      }
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  async function handleToggleBookmark() {
    try {
      const data = await toggleBookmark(request, courseId, lessonId);
      updateLessonData((current) => ({ ...current, bookmarked: data.bookmarked }));
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  async function handleToggleLessonProgress(completed) {
    if (isUpdatingProgress) return false;
    setIsUpdatingProgress(true);
    setActionError("");
    try {
      const updatedEnrollment = await toggleLessonProgress(
        request,
        courseId,
        lessonId,
        completed,
      );
      setEnrollmentData((current) => current.key === enrollmentKey
        ? { ...current, enrollment: updatedEnrollment }
        : current);
      return true;
    } catch (requestError) {
      setActionError(requestError.message);
      return false;
    } finally {
      setIsUpdatingProgress(false);
    }
  }

  async function handleCompleteAndNext() {
    const updated = await handleToggleLessonProgress(true);
    if (updated && nextLesson) {
      navigate(`/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(nextLesson._id)}`);
    }
  }

  function getLimitMessage() {
    if (limitReason === "retryDisabled") return t("learning.retryDisabled");
    if (limitReason === "attemptConflict") return t("learning.attemptConflict");
    return t("learning.maxAttemptsReached");
  }

  function renderDiscussion(item, depth = 0) {
    const roleLabel = item.author?.role === "teacher"
      ? t("learning.roleTeacher")
      : item.author?.role === "admin"
        ? t("learning.roleAdmin")
        : "";
    return (
      <article className={`discussion-comment${depth ? " is-reply" : ""}`} key={item._id}>
        <header>
          <strong>{item.author?.name || t("learning.user")}</strong>
          {roleLabel && <span className="discussion-role-badge">{roleLabel}</span>}
        </header>
        <p>{item.body}</p>
        {canDiscuss && (
          <div className="discussion-actions">
            <button type="button" onClick={() => {
              setReplyTarget(String(item._id));
              setReplyText("");
            }}>
              {t("learning.reply")}
            </button>
            {(user?.role === "teacher" || user?.role === "admin") && (
              <button type="button" onClick={() => handleDeleteDiscussion(item._id)}>
                {t("learning.delete")}
              </button>
            )}
          </div>
        )}
        {replyTarget === String(item._id) && (
          <form className="discussion-reply-form" onSubmit={(event) => {
            event.preventDefault();
            handlePostDiscussion(String(item._id));
          }}>
            <textarea
              value={replyText}
              onChange={(event) => setReplyText(event.target.value)}
              placeholder={t("learning.replyPlaceholder")}
              maxLength={3000}
              required
            />
            <button type="submit">{t("learning.sendReply")}</button>
            <button type="button" onClick={() => setReplyTarget("")}>{t("shared.cancel")}</button>
          </form>
        )}
        {item.replies.length > 0 && (
          <div className="discussion-replies">
            {item.replies.map((reply) => renderDiscussion(reply, depth + 1))}
          </div>
        )}
      </article>
    );
  }

  if (loadError) {
    return (
      <div className="learning-page">
        <Navbar />
        <main className="learning-shell">
          <p role="alert" className="learning-error">{loadError}</p>
          <Link className="learning-back" to={`/courses/${courseId}`}>{t("learning.courseBack")}</Link>
        </main>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="learning-page">
        <Navbar />
        <main className="learning-shell"><p role="status">{t("learning.loadingCourse")}</p></main>
      </div>
    );
  }

  if (quizId) {
    return (
      <div className="learning-page">
        <Navbar />
        <main className="learning-shell quiz-shell">
          <Link className="learning-back" to={lessonId
            ? `/courses/${courseId}/lessons/${lessonId}`
            : `/courses/${courseId}`}
          >
            {lessonId ? t("learning.lessonBack") : t("learning.courseQuizBack")}
          </Link>
          {!canTakeQuiz ? (
            <section className="quiz-header">
              <h1>{t("learning.quizLockedTitle")}</h1>
              <p>{t("learning.quizLockedText")}</p>
              <Link className="learning-primary-link" to={`/courses/${courseId}`}>
                {t("learning.enrollToUnlock")}
              </Link>
            </section>
          ) : quizLoading ? (
            <p role="status">{t("learning.loadingQuiz")}</p>
          ) : quiz ? (
            <>
              <header className="quiz-header">
                <p className="learning-eyebrow">{t("learning.quiz")}</p>
                <h1>{quiz.title}</h1>
                {quiz.description && <p>{quiz.description}</p>}
                <div className="quiz-attempt-summary">
                  {quiz.timeLimitMinutes
                    ? `${quiz.timeLimitMinutes} ${t("course.duration.minutes")} · `
                    : ""}
                  {t("learning.quizPassing")} {quiz.passingScore}%
                  <span>{t("learning.attemptCount")}: {attemptsUsed}/{quiz.maxAttempts}</span>
                </div>
                <div className="quiz-lives-row">
                  <span
                    className="quiz-lives"
                    role="img"
                    aria-label={`${t("learning.livesRemaining")}: ${quizAttempt?.livesRemaining ?? 3}`}
                  >
                    {[0, 1, 2].map((index) => (
                      <span
                        key={index}
                        className={(quizAttempt?.livesRemaining ?? 3) > index ? "is-filled" : ""}
                        aria-hidden="true"
                      >
                        ♥
                      </span>
                    ))}
                  </span>
                  <span>{t("learning.livesHint")}</span>
                  <span className="quiz-diamonds-hint">◆ {t("learning.diamondsHint")}</span>
                  {activeAttempt && (
                    <span className="quiz-hint-balance">{t("learning.hintTokens", { count: hintTokens })}</span>
                  )}
                </div>
                {activeAttempt && timerText && (
                  <p className={`quiz-countdown${remainingSeconds < 60 ? " is-warning" : ""}`} role="timer">
                    {t("learning.timeRemaining")}: <strong>{timerText}</strong>
                  </p>
                )}
              </header>

              {actionError && (
                <div className="learning-action-alert" role="alert">
                  <span>{actionError}</span>
                  <button type="button" aria-label={t("shared.dismiss")} onClick={() => setActionError("")}>×</button>
                </div>
              )}

              {timerExpired && (
                <div className="learning-action-alert" role="alert">
                  <span>{t("learning.timeExpired")}</span>
                  {canRetakeAfterTimeout && (
                    <button type="button" onClick={handleStartAttempt}>
                      {t("learning.startNewAttempt")}
                    </button>
                  )}
                </div>
              )}

              {!quizAttempt && !timerExpired && !activeAttempt && !canStartQuiz && (
                <p className="quiz-limit-message" role="status">{getLimitMessage()}</p>
              )}

              {!quizAttempt && activeAttempt && (
                <form onSubmit={(event) => {
                  event.preventDefault();
                  handleSubmitQuiz();
                }} className="quiz-form">
                  {quiz.questions.map((question, index) => (
                    <fieldset className="quiz-question" key={question._id || index}>
                      <legend>
                        {index + 1}. {question.text}
                        <span>{question.points} {t("learning.points")}</span>
                      </legend>
                      {question.type === "boolean"
                        ? [true, false].map((value) => (
                            <label key={String(value)}>
                              <input
                                type="radio"
                                name={`q${index}`}
                                checked={answers[index] === value}
                                onChange={() => handleQuizAnswer(index, question, null, value)}
                              />
                              {value ? t("learning.true") : t("learning.false")}
                            </label>
                          ))
                        : question.options.map((option, optionIndex) => (
                            <label key={option._id || optionIndex}>
                              <input
                                type={question.type === "multiple" ? "checkbox" : "radio"}
                                name={`q${index}`}
                                checked={question.type === "multiple"
                                  ? Array.isArray(answers[index]) && answers[index].includes(optionIndex)
                                  : answers[index] === optionIndex}
                                onChange={() => handleQuizAnswer(index, question, optionIndex)}
                              />
                              {option.text}
                            </label>
                          ))}
                      {question._id && (
                        <div className="quiz-hint-row">
                          {questionHints[question._id] ? (
                            <p className="quiz-hint-text" role="status">
                              {questionHints[question._id]}
                            </p>
                          ) : hintTokens > 0 ? (
                            <button
                              type="button"
                              className="quiz-hint-btn"
                              disabled={hintLoadingId === question._id}
                              onClick={() => handleUseHint(question._id)}
                            >
                              {t("learning.useHint")}
                            </button>
                          ) : (
                            <span className="quiz-hint-empty">
                              {t("learning.noHintTokens")} ·{" "}
                              <Link to="/rewards">{t("learning.hintFromStore")}</Link>
                            </span>
                          )}
                        </div>
                      )}
                    </fieldset>
                  ))}
                  <button className="learning-primary" type="submit" disabled={isSubmittingQuiz}>
                    {isSubmittingQuiz ? t("learning.submittingQuiz") : t("learning.submitQuiz")}
                  </button>
                </form>
              )}

              {quizAttempt && (
                <section className="quiz-result" role="status">
                  <h2>{quizAttempt.passed ? t("learning.quizPassed") : t("learning.quizRetry")}</h2>
                  <p>{quizAttempt.score}% · {quizAttempt.earnedPoints}/{quizAttempt.totalPoints} {t("learning.points")}</p>
                  {(quizReward?.livesRemaining ?? quizAttempt.livesRemaining) !== undefined && (
                    <div className="quiz-reward-card">
                      <h3>{t("learning.rewardTitle")}</h3>
                      <div className="quiz-reward-rows">
                        <span>
                          {t("learning.livesRemaining")}:{" "}
                          <span className="quiz-lives" aria-hidden="true">
                            {[0, 1, 2].map((index) => (
                              <span
                                key={index}
                                className={(quizReward?.livesRemaining ?? quizAttempt.livesRemaining ?? 3) > index ? "is-filled" : ""}
                              >
                                ♥
                              </span>
                            ))}
                          </span>{" "}
                          ({quizReward?.livesRemaining ?? quizAttempt.livesRemaining})
                        </span>
                        <span>
                          {t("learning.mistakes")}: {quizReward?.mistakesCount ?? quizAttempt.mistakesCount ?? 0}
                        </span>
                        <span>
                          ◆ {t("learning.diamondsAwarded")}: {quizReward?.diamondsAwarded ?? quizAttempt.diamondsAwarded ?? 0}
                        </span>
                        {(quizReward?.rewardDelta ?? 0) > 0 && (
                          <strong className="quiz-reward-delta">
                            {t("learning.newlyEarned", { count: quizReward.rewardDelta })}
                          </strong>
                        )}
                        {(quizReward?.rewardDelta ?? 0) === 0
                          && quizAttempt.passed
                          && (quizReward?.diamondsAwarded ?? quizAttempt.diamondsAwarded ?? 0) > 0 && (
                          <span>{t("learning.alreadyMaxDiamonds")}</span>
                        )}
                        {quizReward?.diamondsBalance !== undefined && quizReward?.diamondsBalance !== null && (
                          <span>
                            ◆ {t("learning.balanceNow")}: {quizReward.diamondsBalance}
                          </span>
                        )}
                      </div>
                      <div className="quiz-reward-links">
                        <Link to="/shop">◆ {t("learning.viewShop")}</Link>
                        <Link to="/leaderboard">{t("learning.viewLeaderboard")} →</Link>
                      </div>
                    </div>
                  )}
                  <div>
                    {(quizAttempt.results || []).map((result, index) => (
                      <p key={result.questionId}>
                        <strong>{index + 1}. {result.correct
                          ? t("learning.correct")
                          : t("learning.incorrect")}</strong>
                        {result.explanation && <span> — {result.explanation}</span>}
                      </p>
                    ))}
                  </div>
                  {quiz.allowRetry && canStartQuiz && (
                    <button type="button" className="learning-primary" onClick={handleStartAttempt}>
                      {t("learning.retakeQuiz")}
                    </button>
                  )}
                </section>
              )}

              {attempts.length > 0 && (
                <section className="quiz-attempt-history">
                  <h2>{t("learning.pastAttempts")}</h2>
                  <ul>
                    {attempts.map((attempt) => (
                      <li key={attempt._id}>
                        <span>{formatCourseDate(attempt.submittedAt, language, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}</span>
                        <strong>{attempt.score}%</strong>
                        <span className={attempt.passed ? "is-passed" : "is-failed"}>
                          {attempt.passed ? t("learning.passed") : t("learning.failed")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <p role="status">{t("learning.loadingQuiz")}</p>
          )}
        </main>
      </div>
    );
  }

  if (!lessonInfo) {
    return (
      <div className="learning-page">
        <Navbar />
        <main className="learning-shell">
          <p>{t("learning.courseNotFound")}</p>
          <Link className="learning-back" to={`/courses/${courseId}`}>{t("learning.courseBack")}</Link>
        </main>
      </div>
    );
  }

  const { lesson } = lessonInfo;
  const hasFullAccess = course.hasContentAccess === true || isEnrolledStudent;
  const isPublicPreview = lesson.status === "published" && lesson.isFreePreview === true;
  const isLocked = !hasFullAccess && !isPublicPreview;
  const linkedQuizzes = courseQuizzes.filter(
    (item) => String(item.lesson) === String(lessonId),
  );
  return (
    <div className="learning-page">
      <Navbar />
      <main className="learning-shell">
        {actionError && (
          <div className="learning-action-alert" role="alert">
            <span>{actionError}</span>
            <button
              type="button"
              aria-label={t("shared.dismiss")}
              onClick={() => setActionError("")}
            >
              ×
            </button>
          </div>
        )}
        <div className={`learning-layout${isEnrolledStudent ? " has-tools" : ""}${canDiscuss ? " has-discussion" : ""}`}>
          <aside className="lesson-sidebar">
            <Link to={`/courses/${courseId}`}>{t("learning.courseBack")}</Link>
            <h2>{getLocalizedCourseText(course, "title", language)}</h2>
            {(course.curriculum || []).map((module, moduleIndex) => (
              <section key={module._id || moduleIndex}>
                <h3>{getLocalizedCourseText(module, "title", language)}</h3>
                {(module.lessons || [])
                  .filter((item) => item.status !== "draft")
                  .map((item) => {
                    const completed = completedLessons.has(String(item._id));
                    return (
                      <Link
                        key={item._id}
                        className={String(item._id) === String(lessonId) ? "active" : ""}
                        to={`/courses/${courseId}/lessons/${item._id}`}
                      >
                        <span>{getLocalizedCourseText(item, "title", language)}</span>
                        {completed && <span aria-label={t("learning.completed")} className="lesson-complete-check">✓</span>}
                      </Link>
                    );
                  })}
              </section>
            ))}
          </aside>

          <article className="lesson-content">
            {isPublicPreview && !hasFullAccess && (
              <p className="lesson-preview-badge">{t("learning.freePreview")}</p>
            )}
            {isLocked ? (
              <section className="lesson-locked" role="status">
                <h1>{t("learning.lessonLockedTitle")}</h1>
                <p>{t("learning.lessonLockedText")}</p>
                <Link className="learning-primary-link" to={`/courses/${courseId}`}>
                  {t("learning.enrollToUnlock")}
                </Link>
              </section>
            ) : (
              <>
                <p className="learning-eyebrow">{t("learning.lesson")}</p>
                <h1>{getLocalizedCourseText(lesson, "title", language)}</h1>
                {getLocalizedCourseText(lesson, "description", language) && (
                  <p className="lesson-description">{getLocalizedCourseText(lesson, "description", language)}</p>
                )}
                <LessonVideo videoUrl={lesson.videoUrl} t={t} />
                {String(lesson._id || "").startsWith("64c2c100") && (
                  <ChessLessonBoard key={lesson._id} lessonId={lesson._id} />
                )}
                {["software & it", "web development", "programming"].includes(
                  String(course?.category || "").trim().toLowerCase(),
                ) && <CodeSandbox key={`sb-${lesson._id}`} />}
                {(lesson.flashcards?.length > 0 || lesson.takeaways?.length > 0) && (
                  <FlashcardDeck
                    key={`fc-${lesson._id}`}
                    flashcards={lesson.flashcards}
                    takeaways={lesson.takeaways}
                  />
                )}
                {lesson.learningObjectives?.length > 0 && (
                  <section>
                    <h2>{t("learning.objectives")}</h2>
                    <ul>{lesson.learningObjectives.map((item, index) => <li key={index}>{item}</li>)}</ul>
                  </section>
                )}
                {getLocalizedCourseText(lesson, "content", language) && (
                  <section className="lesson-rich-content">
                    <SafeMarkdown>{getLocalizedCourseText(lesson, "content", language)}</SafeMarkdown>
                  </section>
                )}
                {lesson.practiceInstructions && (
                  <section>
                    <h2>{t("learning.practice")}</h2>
                    <SafeMarkdown>{lesson.practiceInstructions}</SafeMarkdown>
                  </section>
                )}
                {lesson.takeaways?.length > 0 && (
                  <section>
                    <h2>{t("learning.takeaways")}</h2>
                    <ul>{lesson.takeaways.map((item, index) => <li key={index}>{item}</li>)}</ul>
                  </section>
                )}
                {lesson.resources?.length > 0 && (
                  <section>
                    <h2>{t("learning.resources")}</h2>
                    <div className="resource-list">
                      {lesson.resources.map((resource, index) => {
                        const href = getSafeExternalUrl(resource.url);
                        return href ? (
                          <a key={resource._id || index} href={href} target="_blank" rel="noopener noreferrer">
                            <strong>{resource.name}</strong>
                            <span>{resource.description || resource.type}</span>
                          </a>
                        ) : null;
                      })}
                    </div>
                  </section>
                )}

                {isEnrolledStudent && (
                  <div className="lesson-completion-actions">
                    <button
                      type="button"
                      aria-pressed={completedLessons.has(String(lessonId))}
                      disabled={isUpdatingProgress}
                      onClick={() => handleToggleLessonProgress(!completedLessons.has(String(lessonId)))}
                    >
                      {completedLessons.has(String(lessonId))
                        ? t("learning.completedUndo")
                        : t("learning.markComplete")}
                    </button>
                    {nextLesson && (
                      <button
                        type="button"
                        disabled={isUpdatingProgress}
                        onClick={handleCompleteAndNext}
                      >
                        {t("learning.completeAndNext")}
                      </button>
                    )}
                  </div>
                )}

                {isEnrolledStudent && linkedQuizzes.length > 0 && (
                  <section className="lesson-linked-quizzes">
                    <h2>{t("learning.lessonQuizzes")}</h2>
                    {linkedQuizzes.map((item) => (
                      <Link
                        key={item._id}
                        to={`/courses/${courseId}/lessons/${lessonId}/quizzes/${item._id}`}
                      >
                        {item.title}
                      </Link>
                    ))}
                  </section>
                )}

                <div className="lesson-navigation">
                  {previousLesson
                    ? <Link to={`/courses/${courseId}/lessons/${previousLesson._id}`}>← {getLocalizedCourseText(previousLesson, "title", language)}</Link>
                    : <span />}
                  {nextLesson
                    ? <Link to={`/courses/${courseId}/lessons/${nextLesson._id}`}>{getLocalizedCourseText(nextLesson, "title", language)} →</Link>
                    : <span />}
                </div>
                {!hasFullAccess && (
                  <div className="preview-enroll-cta">
                    <p>{t("learning.enrollForFullCourse")}</p>
                    <Link className="learning-primary-link" to={`/courses/${courseId}`}>
                      {t("learning.enrollToUnlock")}
                    </Link>
                  </div>
                )}
              </>
            )}
          </article>

          {isEnrolledStudent && !isLocked && (
            <aside className="lesson-tools">
              <button type="button" className="bookmark-button" onClick={handleToggleBookmark}>
                {bookmarked ? t("learning.bookmarked") : t("learning.bookmark")}
              </button>
              <section>
                <h2>{t("learning.notes")}</h2>
                <textarea
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  placeholder={t("learning.notePlaceholder")}
                />
                <button type="button" onClick={handleSaveNote}>
                  {activeNoteId ? t("learning.updateNote") : t("learning.save")}
                </button>
                {notes.map((note) => (
                  <article key={note._id}>
                    <p>{note.body}</p>
                    <button type="button" onClick={() => {
                      setActiveNoteId(note._id);
                      setNoteText(note.body);
                    }}>{t("learning.edit")}</button>
                    <button type="button" onClick={() => handleDeleteNote(note._id)}>
                      {t("learning.delete")}
                    </button>
                  </article>
                ))}
              </section>
            </aside>
          )}

          {canDiscuss && !isLocked && (
            <section className="lesson-discussion-panel">
              <h2>{t("learning.discussion")}</h2>
              {discussionTree.length === 0
                ? <p>{t("learning.noDiscussion")}</p>
                : discussionTree.map((item) => renderDiscussion(item))}
              {canDiscuss && (
                <form onSubmit={(event) => {
                  event.preventDefault();
                  handlePostDiscussion();
                }}>
                  <textarea
                    value={discussionText}
                    onChange={(event) => setDiscussionText(event.target.value)}
                    placeholder={t("learning.discussionPlaceholder")}
                    maxLength={3000}
                    required
                  />
                  <button type="submit">{t("learning.send")}</button>
                </form>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
