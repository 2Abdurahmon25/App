import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import { getCourse } from "../api/courses.js";
import {
  createDiscussion, deleteNote, getBookmarks, getDiscussions,
  startQuiz,
  getNotes, getQuiz, saveNote, submitQuiz, toggleBookmark,
} from "../api/learning.js";
import "./LearningWorkspace.css";

function findLesson(course, lessonId) {
  for (let moduleIndex=0; moduleIndex<(course?.curriculum || []).length; moduleIndex+=1) {
    const lessons=(course.curriculum[moduleIndex].lessons || []);
    const lessonIndex=lessons.findIndex((item)=>String(item._id)===String(lessonId));
    if (lessonIndex>=0) return { lesson:lessons[lessonIndex], module:course.curriculum[moduleIndex], moduleIndex, lessonIndex };
  }
  return null;
}

function allLessons(course) {
  return (course?.curriculum || []).flatMap((module)=>module.lessons || []).filter((lesson)=>lesson.status !== "draft");
}

function getLessonVideo(videoUrl) {
  if (typeof videoUrl !== "string" || !videoUrl.trim()) return null;

  let url;
  try {
    url = new URL(videoUrl.trim());
  } catch {
    return { type: "invalid" };
  }
  if (
    !["http:", "https:"].includes(url.protocol)
    || url.username
    || url.password
  ) {
    return { type: "invalid" };
  }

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

export default function LearningWorkspace() {
  const { courseId, lessonId, quizId } = useParams();
  const { request, accessToken, user } = useAuth();
  const { t } = usePreferences();
  const [course, setCourse] = useState(null);
  const [error, setError] = useState("");
  const [quiz, setQuiz] = useState(null);
  const [quizAttempt, setQuizAttempt] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [discussion, setDiscussion] = useState([]);
  const [discussionText, setDiscussionText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [notes, setNotes] = useState([]);
  const [activeNoteId, setActiveNoteId] = useState("");
  const [bookmarked, setBookmarked] = useState(false);
  const [isSubmittingQuiz, setIsSubmittingQuiz] = useState(false);

  useEffect(()=> {
    let active=true;
    getCourse(courseId, undefined, accessToken).then((data)=>{
      if (active) setCourse(data);
    }).catch((requestError)=>active && setError(requestError.message));
    return ()=>{ active=false; };
  },[courseId,accessToken]);

  useEffect(()=> {
    if (!course || quizId || user?.role !== "student") return;
    let active=true;
    Promise.all([
      getNotes(request,courseId),
      getDiscussions(request,courseId,lessonId),
      getBookmarks(request),
    ])
      .then(([noteData,discussionData,bookmarkData])=>{
        if (!active) return;
        const lessonNotes=(noteData.notes || []).filter((note)=>String(note.lesson)===String(lessonId));
        setNotes(lessonNotes);
        setDiscussion(discussionData.discussions || []);
        setBookmarked((bookmarkData.bookmarks || []).some(
          (bookmark) => String(bookmark.lesson) === String(lessonId),
        ));
      }).catch((requestError)=>active && setError(requestError.message));
    return ()=>{ active=false; };
  },[course,courseId,lessonId,quizId,request,user?.role]);

  useEffect(()=> {
    if (!quizId) return undefined;
    let active=true;
    Promise.all([
      getQuiz(request,courseId,quizId),
      startQuiz(request,courseId,quizId),
    ]).then(([data])=>{
      if (active) { setQuiz(data.quiz); setAnswers(data.quiz.questions.map(()=>null)); }
    }).catch((requestError)=>active && setError(requestError.message));
    return ()=>{ active=false; };
  },[courseId,quizId,request]);

  const lessonInfo=useMemo(()=>course ? findLesson(course,lessonId) : null,[course,lessonId]);
  const lessonList=useMemo(()=>allLessons(course),[course]);
  const lessonIndex=lessonList.findIndex((item)=>String(item._id)===String(lessonId));
  const previousLesson=lessonIndex>0?lessonList[lessonIndex-1]:null;
  const nextLesson=lessonIndex>=0&&lessonIndex<lessonList.length-1?lessonList[lessonIndex+1]:null;

  async function handlePostDiscussion() {
    if (!discussionText.trim()) return;
    try {
      const data=await createDiscussion(request,courseId,lessonId,discussionText);
      setDiscussion((items)=>[...items,data.discussion]);
      setDiscussionText("");
    } catch (requestError) { setError(requestError.message); }
  }

  async function handleSaveNote() {
    if (!noteText.trim()) return;
    try {
      const data=await saveNote(request,courseId,lessonId,noteText,activeNoteId);
      setNotes((items)=>activeNoteId ? items.map((item)=>String(item._id)===activeNoteId?data.note:item) : [data.note,...items]);
      setNoteText(""); setActiveNoteId("");
    } catch (requestError) { setError(requestError.message); }
  }

  async function handleDeleteNote(noteId) {
    if (!window.confirm(t("learning.deleteNoteConfirm"))) return;
    try {
      await deleteNote(request,courseId,noteId);
      setNotes((items)=>items.filter((item)=>String(item._id)!==String(noteId)));
      if (activeNoteId===noteId) { setActiveNoteId(""); setNoteText(""); }
    } catch (requestError) { setError(requestError.message); }
  }

  async function handleSubmitQuiz() {
    if (isSubmittingQuiz) return;
    const unanswered = quiz?.questions?.some((question, index) => {
      const answer = answers[index];
      if (question.type === "multiple") {
        return !Array.isArray(answer) || answer.length === 0;
      }
      return answer === null || answer === undefined;
    });
    if (unanswered) {
      setError(t("learning.answerAll"));
      return;
    }

    setError("");
    setIsSubmittingQuiz(true);
    try {
      const data=await submitQuiz(request,courseId,quizId,answers);
      setQuizAttempt(data.attempt);
    } catch (requestError) { setError(requestError.message); }
    finally { setIsSubmittingQuiz(false); }
  }

  function handleQuizAnswer(questionIndex, question, optionIndex, booleanAnswer) {
    setAnswers((items)=>items.map((item,index)=>{
      if (index !== questionIndex) return item;
      if (typeof booleanAnswer === "boolean") return booleanAnswer;
      if (question.type === "multiple") {
        const selected=Array.isArray(item) ? [...item] : [];
        return selected.includes(optionIndex)
          ? selected.filter((value)=>value!==optionIndex)
          : [...selected,optionIndex];
      }
      return optionIndex;
    }));
  }

  if (error) return <div className="learning-page"><Navbar/><main className="learning-shell"><p role="alert" className="learning-error">{error}</p></main></div>;
  if (!course) return <div className="learning-page"><Navbar/><main className="learning-shell"><p role="status">{t("learning.loadingCourse")}</p></main></div>;

  if (quizId) return (
    <div className="learning-page"><Navbar/><main className="learning-shell quiz-shell">
      <Link className="learning-back" to={lessonId ? `/courses/${courseId}/lessons/${lessonId}` : `/courses/${courseId}`}>
        {lessonId ? t("learning.lessonBack") : t("learning.courseQuizBack")}
      </Link>
      {quiz ? (
        <>
          <header className="quiz-header"><p className="learning-eyebrow">{t("learning.quiz")}</p><h1>{quiz.title}</h1><p>{quiz.description}</p><div>{quiz.timeLimitMinutes?`${quiz.timeLimitMinutes} ${t("course.duration.minutes")} · `:""}{t("learning.quizPassing")} {quiz.passingScore}%</div></header>
          {!quizAttempt ? (
            <form onSubmit={(event)=>{event.preventDefault();handleSubmitQuiz();}} className="quiz-form">
              {quiz.questions.map((question,index)=>(
                <fieldset className="quiz-question" key={question._id}>
                  <legend>{index+1}. {question.text} <span>{question.points} {t("learning.points")}</span></legend>
                  {question.type==="boolean" ? [true,false].map((value)=>(
                    <label key={String(value)}><input type="radio" name={`q${index}`} checked={answers[index]===value} onChange={()=>handleQuizAnswer(index,question,null,value)}/>{value?t("learning.true"):t("learning.false")}</label>
                  )) : question.options.map((option,optionIndex)=>(
                    <label key={option._id||optionIndex}>
                      <input type={question.type==="multiple"?"checkbox":"radio"} name={`q${index}`} checked={question.type==="multiple"?Array.isArray(answers[index])&&answers[index].includes(optionIndex):answers[index]===optionIndex}
                        onChange={()=>handleQuizAnswer(index,question,optionIndex)}/>
                      {option.text}
                    </label>
                  ))}
                </fieldset>
              ))}
              <button className="learning-primary" type="submit" disabled={isSubmittingQuiz}>
                {isSubmittingQuiz ? t("learning.submittingQuiz") : t("learning.submitQuiz")}
              </button>
            </form>
          ) : (
            <section className="quiz-result" role="status"><h2>{quizAttempt.passed?t("learning.quizPassed"):t("learning.quizRetry")}</h2><p>{quizAttempt.score}% · {quizAttempt.earnedPoints}/{quizAttempt.totalPoints} {t("learning.points")}</p>
              <div>{quizAttempt.results.map((result,index)=><p key={result.questionId}><strong>{index+1}. {result.correct?t("learning.correct"):t("learning.incorrect")}</strong>{result.explanation&&<span> — {result.explanation}</span>}</p>)}</div>
            </section>
          )}
        </>
      ) : <p>{t("learning.loadingQuiz")}</p>}
    </main></div>
  );

  if (!lessonInfo) return <div className="learning-page"><Navbar/><main className="learning-shell"><p>{t("learning.courseNotFound")}</p></main></div>;
  const { lesson }=lessonInfo;
  return (
    <div className="learning-page"><Navbar/><main className="learning-shell">
      <div className="learning-layout">
        <aside className="lesson-sidebar"><Link to={`/courses/${courseId}`}>{t("learning.courseBack")}</Link><h2>{course.title}</h2>{(course.curriculum||[]).map((module,moduleIndex)=><section key={moduleIndex}><h3>{module.title}</h3>{(module.lessons||[]).filter((item)=>item.status!=="draft").map((item)=><Link key={item._id} className={String(item._id)===String(lessonId)?"active":""} to={`/courses/${courseId}/lessons/${item._id}`}>{item.title}</Link>)}</section>)}</aside>
        <article className="lesson-content">
          <p className="learning-eyebrow">{t("learning.lesson")}</p><h1>{lesson.title}</h1>{lesson.description&&<p className="lesson-description">{lesson.description}</p>}
          {lesson.videoUrl && <LessonVideo videoUrl={lesson.videoUrl} t={t} />}
          {lesson.learningObjectives?.length>0&&<section><h2>{t("learning.objectives")}</h2><ul>{lesson.learningObjectives.map((item,index)=><li key={index}>{item}</li>)}</ul></section>}
          {lesson.content&&<section className="lesson-rich-content">{lesson.content.split("\n").map((line,index)=><p key={index}>{line}</p>)}</section>}
          {lesson.practiceInstructions&&<section><h2>{t("learning.practice")}</h2><p>{lesson.practiceInstructions}</p></section>}
          {lesson.takeaways?.length>0&&<section><h2>{t("learning.takeaways")}</h2><ul>{lesson.takeaways.map((item,index)=><li key={index}>{item}</li>)}</ul></section>}
          {lesson.resources?.length>0&&<section><h2>{t("learning.resources")}</h2><div className="resource-list">{lesson.resources.map((resource,index)=><a key={index} href={resource.url} target="_blank" rel="noreferrer"><strong>{resource.name}</strong><span>{resource.description||resource.type}</span></a>)}</div></section>}
          <div className="lesson-navigation">{previousLesson?<Link to={`/courses/${courseId}/lessons/${previousLesson._id}`}>← {previousLesson.title}</Link>:<span/>}{nextLesson?<Link to={`/courses/${courseId}/lessons/${nextLesson._id}`}>{nextLesson.title} →</Link>:<span/>}</div>
        </article>
        {user?.role==="student"&&<aside className="lesson-tools"><button type="button" className="bookmark-button" onClick={async()=>{const data=await toggleBookmark(request,courseId,lessonId);setBookmarked(data.bookmarked);}}>{bookmarked?t("learning.bookmarked"):t("learning.bookmark")}</button>
          <section><h2>{t("learning.notes")}</h2><textarea value={noteText} onChange={(event)=>setNoteText(event.target.value)} placeholder={t("learning.notePlaceholder")}/><button type="button" onClick={handleSaveNote}>{activeNoteId?t("learning.updateNote"):t("learning.save")}</button>{notes.map((note)=><article key={note._id}><p>{note.body}</p><button type="button" onClick={()=>{setActiveNoteId(note._id);setNoteText(note.body);}}>{t("learning.edit")}</button><button type="button" onClick={()=>handleDeleteNote(note._id)}>{t("learning.delete")}</button></article>)}</section>
          <section><h2>{t("learning.discussion")}</h2>{discussion.map((item)=><article key={item._id}><strong>{item.author?.name||t("learning.user")}</strong><p>{item.body}</p></article>)}<textarea value={discussionText} onChange={(event)=>setDiscussionText(event.target.value)} placeholder={t("learning.discussionPlaceholder")}/><button type="button" onClick={handlePostDiscussion}>{t("learning.send")}</button></section>
        </aside>}
      </div>
    </main></div>
  );
}
