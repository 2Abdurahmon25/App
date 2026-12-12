import { useEffect, useState } from "react";
import DashboardSidebar from "../../components/DashboardSidebar.jsx";
import useAuth from "../../context/useAuth.js";
import { getTeacherAnalytics } from "../../api/teacher.js";
import { getManagedCourses } from "../../api/courses.js";
import { getQuizAnalytics } from "../../api/learning.js";
import "./Teacher.css";

export default function TeacherAnalytics() {
  const { request } = useAuth();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [managedCourses,setManagedCourses]=useState([]);
  const [courseId,setCourseId]=useState("");
  const [quizReport,setQuizReport]=useState([]);

  useEffect(() => {
    let active = true;
    getTeacherAnalytics(request)
      .then((result) => {
        if (active) {
          setData(result);
          setStatus("ready");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || "Analitikani yuklab bo‘lmadi.");
          setStatus("error");
        }
      });
    return () => {
      active = false;
    };
  }, [request]);

  useEffect(()=>{
    let active=true;
    getManagedCourses(request).then((items)=>{
      if(active){setManagedCourses(items);if(items.length)setCourseId(String(items[0]._id||items[0].id));}
    }).catch(()=>{});
    return ()=>{active=false;};
  },[request]);

  useEffect(()=>{
    if(!courseId)return undefined;
    let active=true;
    getQuizAnalytics(request,courseId).then((result)=>{
      if(active)setQuizReport(result.report||[]);
    }).catch((requestError)=>{
      if(active)setError(requestError.message||"Quiz analitikasi yuklanmadi.");
    });
    return ()=>{active=false;};
  },[courseId,request]);

  const trends = data?.enrollmentTrends || [];
  const courses = data?.coursePerformance || [];
  const maxCount = Math.max(1, ...trends.map((item) => item.count));

  return (
    <div className="teacher-page">
      <DashboardSidebar activeItem="analytics" />
      <main className="teacher-main">
        <div className="teacher-content">
          <header className="teacher-heading">
            <div>
              <span className="teacher-eyebrow">ANALITIKA</span>
              <h1>Kurs ko‘rsatkichlari</h1>
              <p>Yozilishlar, progress va kurs yakunlanish ko‘rsatkichlari.</p>
            </div>
          </header>

          {status === "loading" && <p className="teacher-state" role="status">Analitika yuklanmoqda...</p>}
          {status === "error" && <p className="teacher-state teacher-state-error" role="alert">{error}</p>}
          {status === "ready" && (
            <>
              <section className="teacher-analytics-grid">
                <article className="teacher-analytics-card">
                  <span>Jami yozilishlar</span>
                  <strong>{data.totalEnrollments}</strong>
                </article>
                <article className="teacher-analytics-card">
                  <span>O‘rtacha progress</span>
                  <strong>{data.averageProgress}%</strong>
                </article>
                <article className="teacher-analytics-card">
                  <span>Kurslar soni</span>
                  <strong>{courses.length}</strong>
                </article>
              </section>

              <section className="teacher-section">
                <div className="teacher-section-heading">
                  <div>
                    <span className="teacher-eyebrow">TRENGLAR</span>
                    <h2>Yozilishlar tarixi</h2>
                  </div>
                </div>
                {trends.length === 0 ? (
                  <p className="teacher-empty-inline">Yozilish ma’lumotlari hali mavjud emas.</p>
                ) : (
                  <div className="teacher-trend-list">
                    {trends.map((item) => (
                      <div className="teacher-trend-row" key={item.date}>
                        <time>{item.date}</time>
                        <div className="teacher-trend-bar">
                          <span style={{ width: `${Math.round((item.count / maxCount) * 100)}%` }} />
                        </div>
                        <strong>{item.count}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="teacher-section">
                <div className="teacher-section-heading">
                  <div><span className="teacher-eyebrow">QUIZ NATIJALARI</span><h2>Quizlar bo‘yicha analitika</h2></div>
                  <select aria-label="Quiz kursini tanlash" value={courseId} onChange={(event)=>setCourseId(event.target.value)}>
                    {managedCourses.map((course)=><option key={course._id} value={course._id}>{course.title}</option>)}
                  </select>
                </div>
                {quizReport.length===0?<p className="teacher-empty-inline">Tanlangan kursda quizlar yoki urinishlar yo‘q.</p>:(
                  <div className="teacher-quiz-analytics">
                    {quizReport.map((item)=>(
                      <article key={item.quiz.id}>
                        <div className="teacher-quiz-summary"><div><strong>{item.quiz.title}</strong><span>{item.quiz.status==="draft"?"Qoralama":"Nashr"}</span></div><div><span>Sinovdagi talabalar</span><strong>{item.attemptedStudents}</strong></div><div><span>O‘rtacha ball</span><strong>{item.averageScore}%</strong></div><div><span>O‘tish darajasi</span><strong>{item.passRate}%</strong></div></div>
                        {item.attempts.length>0&&<div className="teacher-quiz-attempts"><h3>Talaba urinishlari</h3>{item.attempts.map((attempt)=><details key={attempt._id}><summary><span>{attempt.student?.name||"Talaba"}</span><time>{attempt.submittedAt?new Date(attempt.submittedAt).toLocaleString("uz-UZ"):""}</time><strong>{attempt.score}% · {attempt.passed?"O‘tdi":"O‘tmagan"}</strong></summary><div className="teacher-answer-results">{(attempt.results||[]).map((result,index)=><p key={result.questionId||index} className={result.correct?"is-correct":"is-wrong"}>{index+1}. {result.correct?"To‘g‘ri":"Noto‘g‘ri"}{result.explanation?` — ${result.explanation}`:""}</p>)}</div></details>)}</div>}
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="teacher-section">
                <div className="teacher-section-heading">
                  <div>
                    <span className="teacher-eyebrow">KURS BO‘YICHA</span>
                    <h2>Samaradorlik</h2>
                  </div>
                </div>
                {courses.length === 0 ? (
                  <p className="teacher-empty-inline">Kurslar hali mavjud emas.</p>
                ) : (
                  <div className="teacher-course-table">
                    {courses.map((course) => (
                      <article className="teacher-course-row" key={course.courseId}>
                        <div className="teacher-course-name" style={{ gridColumn: "1 / 3" }}>
                          <strong>{course.title}</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>Yozilishlar</span>
                          <strong>{course.enrollments}</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>Progress</span>
                          <strong>{course.averageProgress}%</strong>
                        </div>
                        <div className="teacher-course-metric">
                          <span>Yakunlash</span>
                          <strong>{course.completionRate}%</strong>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
