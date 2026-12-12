import { useEffect, useState } from "react";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import { getManagedCourses } from "../api/courses.js";
import {
  deleteAnnouncement,
  deleteManagedQuiz,
  getManagedAnnouncements,
  getManagedQuizzes,
  saveAnnouncement,
  saveManagedQuiz,
  updateLesson,
} from "../api/learning.js";
import "./TeacherLearningTools.css";

const emptyQuiz = {
  title:"",
  description:"",
  passingScore:70,
  timeLimitMinutes:"",
  maxAttempts:3,
  allowRetry:true,
  status:"draft",
  lesson:"",
  questions:[{
    text:"",
    type:"single",
    options:[{text:""},{text:""}],
    correctAnswerIndex:0,
    correctAnswerIndexes:[0],
    correctBooleanAnswer:true,
    explanation:"",
    points:1,
  }],
};

export default function TeacherLearningTools() {
  const { request } = useAuth();
  const [courses,setCourses]=useState([]);
  const [courseId,setCourseId]=useState("");
  const [tab,setTab]=useState("lessons");
  const [quizzes,setQuizzes]=useState([]);
  const [quiz,setQuiz]=useState(emptyQuiz);
  const [editingQuizId,setEditingQuizId]=useState("");
  const [announcements,setAnnouncements]=useState([]);
  const [announcement,setAnnouncement]=useState({title:"",message:"",pinned:false});
  const [editingAnnouncementId,setEditingAnnouncementId]=useState("");
  const [lesson,setLesson]=useState(null);
  const [status,setStatus]=useState("loading");
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");

  useEffect(()=> {
    let active=true;
    getManagedCourses(request).then((items)=>{
      if(!active)return;
      setCourses(items);
      if(items.length) setCourseId(String(items[0]._id||items[0].id));
      setStatus("ready");
    }).catch((requestError)=>{
      if(active){setError(requestError.message);setStatus("error");}
    });
    return ()=>{active=false;};
  },[request]);

  async function loadCourseData(id) {
    if(!id)return;
    setError(""); setMessage("");
    try {
      const [quizData,announcementData]=await Promise.all([
        getManagedQuizzes(request,id),
        getManagedAnnouncements(request,id),
      ]);
      setQuizzes(quizData.quizzes||[]);
      setAnnouncements(announcementData.announcements||[]);
    } catch(requestError) { setError(requestError.message); }
  }

  useEffect(()=>{
    if(!courseId)return undefined;
    let active=true;
    Promise.all([
      getManagedQuizzes(request,courseId),
      getManagedAnnouncements(request,courseId),
    ]).then(([quizData,announcementData])=>{
      if(!active)return;
      setQuizzes(quizData.quizzes||[]);
      setAnnouncements(announcementData.announcements||[]);
    }).catch((requestError)=>{
      if(active)setError(requestError.message);
    });
    return ()=>{active=false;};
  },[courseId,request]);

  function chooseCourse(event) {
    setCourseId(event.target.value);
    setLesson(null);
  }

  function selectLesson(event) {
    const [moduleIndex,lessonIndex]=event.target.value.split(":").map(Number);
    const selected=courses.find((item)=>String(item._id)===courseId)?.curriculum?.[moduleIndex]?.lessons?.[lessonIndex];
    setLesson(selected ? {...selected,resources:Array.isArray(selected.resources)?selected.resources:[]} : null);
  }

  async function saveLesson(event) {
    event.preventDefault();
    if(!lesson?._id)return;
    try {
      await updateLesson(request,courseId,lesson._id,{
        title:lesson.title,
        description:lesson.description||"",
        durationMinutes:lesson.durationMinutes,
        learningObjectives:lesson.learningObjectives||[],
        content:lesson.content||"",
        videoUrl:lesson.videoUrl||"",
        practiceInstructions:lesson.practiceInstructions||"",
        takeaways:lesson.takeaways||[],
        resources:lesson.resources||[],
        status:lesson.status||"draft",
      });
      setMessage("Dars ma’lumotlari saqlandi.");
    } catch(requestError) { setError(requestError.message); }
  }

  function updateQuestion(index,field,value) {
    setQuiz((current)=>({...current,questions:current.questions.map((item,itemIndex)=>itemIndex===index?{...item,[field]:value}:item)}));
  }

  function updateOption(questionIndex,optionIndex,value) {
    setQuiz((current)=>({...current,questions:current.questions.map((item,itemIndex)=>{
      if(itemIndex!==questionIndex)return item;
      return {...item,options:item.options.map((option,currentIndex)=>currentIndex===optionIndex?{text:value}:option)};
    })}));
  }

  function addOption(questionIndex) {
    setQuiz((current)=>({...current,questions:current.questions.map((item,index)=>index===questionIndex?{...item,options:[...item.options,{text:""}]}:item)}));
  }

  function removeOption(questionIndex,optionIndex) {
    setQuiz((current)=>({...current,questions:current.questions.map((item,index)=>{
      if(index!==questionIndex)return item;
      return {...item,options:item.options.filter((_,currentIndex)=>currentIndex!==optionIndex)};
    })}));
  }

  function addQuestion() {
    setQuiz((current)=>({...current,questions:[...current.questions,{text:"",type:"single",options:[{text:""},{text:""}],correctAnswerIndex:0,correctAnswerIndexes:[0],correctBooleanAnswer:true,explanation:"",points:1}]}));
  }

  function editQuiz(item) {
    setEditingQuizId(String(item._id));
    setQuiz({
      title:item.title||"",
      description:item.description||"",
      passingScore:item.passingScore||70,
      timeLimitMinutes:item.timeLimitMinutes||"",
      maxAttempts:item.maxAttempts||3,
      allowRetry:item.allowRetry!==false,
      status:item.status||"draft",
      lesson:item.lesson||"",
      questions:(item.questions||[]).map((question)=>({
        text:question.text||"",
        type:question.type||"single",
        options:(question.options||[]).map((option)=>({text:option.text||""})),
        correctAnswerIndex:question.correctAnswerIndex,
        correctAnswerIndexes:(question.options||[]).map((option,index)=>option.isCorrect?index:null).filter((value)=>value!==null),
        correctBooleanAnswer:question.correctBooleanAnswer,
        explanation:question.explanation||"",
        points:question.points||1,
      })),
    });
  }

  async function saveQuiz(event) {
    event.preventDefault();
    try {
      await saveManagedQuiz(request,courseId,editingQuizId,{
        ...quiz,
        timeLimitMinutes:quiz.timeLimitMinutes?Number(quiz.timeLimitMinutes):null,
        passingScore:Number(quiz.passingScore),
        maxAttempts:Number(quiz.maxAttempts),
      });
      setMessage(editingQuizId?"Quiz yangilandi.":"Quiz yaratildi.");
      setEditingQuizId(""); setQuiz(emptyQuiz);
      await loadCourseData(courseId);
    } catch(requestError) { setError(requestError.message); }
  }

  async function removeQuiz(id) {
    if(!window.confirm("Bu quizni va uning urinishlarini o‘chirishni xohlaysizmi?"))return;
    try {
      await deleteManagedQuiz(request,courseId,id);
      setMessage("Quiz o‘chirildi.");
      await loadCourseData(courseId);
    } catch(requestError) { setError(requestError.message); }
  }

  async function saveCourseAnnouncement(event) {
    event.preventDefault();
    try {
      await saveAnnouncement(request,courseId,editingAnnouncementId,announcement);
      setMessage(editingAnnouncementId?"E’lon yangilandi.":"E’lon yaratildi.");
      setEditingAnnouncementId(""); setAnnouncement({title:"",message:"",pinned:false});
      await loadCourseData(courseId);
    } catch(requestError) { setError(requestError.message); }
  }

  async function removeAnnouncement(id) {
    if(!window.confirm("Bu e’lonni o‘chirishni xohlaysizmi?"))return;
    try {
      await deleteAnnouncement(request,courseId,id);
      await loadCourseData(courseId);
      setMessage("E’lon o‘chirildi.");
    } catch(requestError) { setError(requestError.message); }
  }

  const selectedCourse=courses.find((item)=>String(item._id)===courseId);
  const lessonOptions=(selectedCourse?.curriculum||[]).flatMap((module,moduleIndex)=>(module.lessons||[]).map((item,lessonIndex)=>({item,moduleIndex,lessonIndex,label:item.title||`Dars ${lessonIndex+1}`})));

  return (
    <div className="learning-tools-page">
      <DashboardSidebar activeItem="learning-tools"/>
      <main className="learning-tools-main">
        <header className="learning-tools-heading"><div><span>O‘QITUVCHI ISH JOYI</span><h1>O‘quv mazmuni</h1><p>Quiz, darslar va kurs e’lonlarini boshqaring.</p></div>
          <label>Kurs<select value={courseId} onChange={chooseCourse}><option value="" disabled>Kursni tanlang</option>{courses.map((item)=><option key={item._id} value={item._id}>{item.title}</option>)}</select></label>
        </header>
        {status==="loading"&&<p>Yuklanmoqda…</p>}
        {error&&<p className="learning-tools-error" role="alert">{error}</p>}
        {message&&<p className="learning-tools-success" role="status">{message}</p>}
        {status==="ready"&&courses.length>0&&<>
          <nav className="learning-tools-tabs" aria-label="Mazmun bo‘limlari">{["lessons","quizzes","announcements"].map((item)=><button type="button" key={item} className={tab===item?"active":""} onClick={()=>setTab(item)}>{item==="lessons"?"Darslar":item==="quizzes"?"Quizlar":"E’lonlar"}</button>)}</nav>

          {tab==="lessons"&&<section className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>DARS TAHRIRI</span><h2>O‘quv materiali</h2></div><select aria-label="Darsni tanlash" onChange={selectLesson} defaultValue=""><option value="" disabled>Darsni tanlang</option>{lessonOptions.map(({item,moduleIndex,lessonIndex,label})=><option key={item._id||`${moduleIndex}:${lessonIndex}`} value={`${moduleIndex}:${lessonIndex}`}>{label}</option>)}</select></div>
            {lesson?<form onSubmit={saveLesson} className="lesson-editor"><label>Sarlavha<input required value={lesson.title||""} onChange={(event)=>setLesson({...lesson,title:event.target.value})}/></label><label>Tavsif<textarea rows={3} value={lesson.description||""} onChange={(event)=>setLesson({...lesson,description:event.target.value})}/></label><label>Kontent<textarea rows={12} value={lesson.content||""} onChange={(event)=>setLesson({...lesson,content:event.target.value})}/></label><label>Video URL<input type="url" value={lesson.videoUrl||""} onChange={(event)=>setLesson({...lesson,videoUrl:event.target.value})}/></label><label>Amaliyot ko‘rsatmalari<textarea rows={4} value={lesson.practiceInstructions||""} onChange={(event)=>setLesson({...lesson,practiceInstructions:event.target.value})}/></label><label>Davomiylik<input type="number" min="1" max="1440" value={lesson.durationMinutes||""} onChange={(event)=>setLesson({...lesson,durationMinutes:event.target.value?Number(event.target.value):undefined})}/></label><label>Holat<select value={lesson.status||"draft"} onChange={(event)=>setLesson({...lesson,status:event.target.value})}><option value="draft">Qoralama</option><option value="published">Nashr</option></select></label><fieldset><legend>Tashqi resurslar</legend>{(lesson.resources||[]).map((resource,index)=><div className="resource-editor" key={index}><input aria-label="Resurs nomi" placeholder="Nomi" value={resource.name||""} onChange={(event)=>setLesson({...lesson,resources:lesson.resources.map((item,itemIndex)=>itemIndex===index?{...item,name:event.target.value}:item)})}/><input aria-label="Resurs URL" type="url" placeholder="https://..." value={resource.url||""} onChange={(event)=>setLesson({...lesson,resources:lesson.resources.map((item,itemIndex)=>itemIndex===index?{...item,url:event.target.value}:item)})}/><button type="button" onClick={()=>setLesson({...lesson,resources:lesson.resources.filter((_,itemIndex)=>itemIndex!==index)})}>Olib tashlash</button></div>)}<button type="button" onClick={()=>setLesson({...lesson,resources:[...(lesson.resources||[]),{name:"",description:"",type:"documentation",url:""}]})}>+ Resurs qo‘shish</button></fieldset><button className="learning-tools-primary" type="submit">Darsni saqlash</button></form>:<p className="learning-tools-empty">Tahrirlash uchun darsni tanlang.</p>}
          </section>}

          {tab==="quizzes"&&<section className="learning-tools-grid"><div className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>QUIZ LAR RO‘YXATI</span><h2>{editingQuizId?"Quizni tahrirlash":"Yangi quiz"}</h2></div></div><form className="quiz-editor" onSubmit={saveQuiz}><div className="quiz-meta"><label>Sarlavha<input required value={quiz.title} onChange={(event)=>setQuiz({...quiz,title:event.target.value})}/></label><label>Tavsif<textarea rows={2} value={quiz.description} onChange={(event)=>setQuiz({...quiz,description:event.target.value})}/></label><label>Dars<select value={quiz.lesson||""} onChange={(event)=>setQuiz({...quiz,lesson:event.target.value})}><option value="">Kurs umumiy</option>{lessonOptions.map(({item})=><option key={item._id} value={item._id}>{item.title}</option>)}</select></label><label>O‘tish balli %<input type="number" min="0" max="100" value={quiz.passingScore} onChange={(event)=>setQuiz({...quiz,passingScore:event.target.value})}/></label><label>Vaqt limiti (daqiqa)<input type="number" min="1" value={quiz.timeLimitMinutes} onChange={(event)=>setQuiz({...quiz,timeLimitMinutes:event.target.value})}/></label><label>Maksimal urinish<input type="number" min="1" max="100" value={quiz.maxAttempts} onChange={(event)=>setQuiz({...quiz,maxAttempts:event.target.value})}/></label><label>Holat<select value={quiz.status} onChange={(event)=>setQuiz({...quiz,status:event.target.value})}><option value="draft">Qoralama</option><option value="published">Nashr</option></select></label><label className="checkbox-label"><input type="checkbox" checked={quiz.allowRetry} onChange={(event)=>setQuiz({...quiz,allowRetry:event.target.checked})}/>Qayta urinishga ruxsat</label></div>
              {quiz.questions.map((question,index)=><fieldset className="quiz-question-editor" key={index}><legend>Savol {index+1}</legend><label>Matn<textarea required rows={2} value={question.text} onChange={(event)=>updateQuestion(index,"text",event.target.value)}/></label><div className="question-settings"><label>Turi<select value={question.type} onChange={(event)=>updateQuestion(index,"type",event.target.value)}><option value="single">Bitta javob</option><option value="multiple">Bir nechta javob</option><option value="boolean">Rost/yolg‘on</option></select></label><label>Ball<input type="number" min="0" max="1000" value={question.points} onChange={(event)=>updateQuestion(index,"points",Number(event.target.value))}/></label></div>{question.type==="boolean"?<label><input type="checkbox" checked={question.correctBooleanAnswer} onChange={(event)=>updateQuestion(index,"correctBooleanAnswer",event.target.checked)}/>Javob rost</label>:<div className="option-list">{question.options.map((option,optionIndex)=><div key={optionIndex}><input required value={option.text} onChange={(event)=>updateOption(index,optionIndex,event.target.value)}/>{question.type==="single"?<label><input type="radio" name={`correct-${index}`} checked={question.correctAnswerIndex===optionIndex} onChange={()=>updateQuestion(index,"correctAnswerIndex",optionIndex)}/>To‘g‘ri</label>:<label><input type="checkbox" checked={(question.correctAnswerIndexes||[]).includes(optionIndex)} onChange={(event)=>{const selected=new Set(question.correctAnswerIndexes||[]);event.target.checked?selected.add(optionIndex):selected.delete(optionIndex);updateQuestion(index,"correctAnswerIndexes",[...selected]);}}/>To‘g‘ri</label>}<button type="button" onClick={()=>removeOption(index,optionIndex)} disabled={question.options.length<=2}>×</button></div>)}<button type="button" onClick={()=>addOption(index)}>+ Variant</button></div>}<label>Tushuntirish<textarea rows={2} value={question.explanation} onChange={(event)=>updateQuestion(index,"explanation",event.target.value)}/></label><button type="button" className="question-remove" onClick={()=>setQuiz({...quiz,questions:quiz.questions.filter((_,itemIndex)=>itemIndex!==index)})} disabled={quiz.questions.length===1}>Savolni olib tashlash</button></fieldset>)}
              <div className="quiz-editor-actions"><button type="button" onClick={addQuestion}>+ Savol qo‘shish</button><button className="learning-tools-primary" type="submit">{editingQuizId?"Quizni saqlash":"Quiz yaratish"}</button>{editingQuizId&&<button type="button" onClick={()=>{setEditingQuizId("");setQuiz(emptyQuiz);}}>Bekor qilish</button>}</div></form></div>
            <aside className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>MAVJUD QUIZLAR</span><h2>Ro‘yxat</h2></div></div>{quizzes.length===0?<p className="learning-tools-empty">Quizlar hali yo‘q.</p>:<div className="learning-tools-list">{quizzes.map((item)=><article key={item._id}><div><strong>{item.title}</strong><span>{item.status==="draft"?"Qoralama":"Nashr"} · {item.questions?.length||0} savol</span></div><button type="button" onClick={()=>editQuiz(item)}>Tahrirlash</button><button type="button" onClick={()=>removeQuiz(item._id)}>O‘chirish</button></article>)}</div>}</aside>
          </section>}

          {tab==="announcements"&&<section className="learning-tools-grid"><div className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>E’LON TUZISH</span><h2>{editingAnnouncementId?"E’lonni tahrirlash":"Yangi e’lon"}</h2></div></div><form className="announcement-editor" onSubmit={saveCourseAnnouncement}><label>Sarlavha<input required value={announcement.title} onChange={(event)=>setAnnouncement({...announcement,title:event.target.value})}/></label><label>Xabar<textarea required rows={8} value={announcement.message} onChange={(event)=>setAnnouncement({...announcement,message:event.target.value})}/></label><label className="checkbox-label"><input type="checkbox" checked={announcement.pinned} onChange={(event)=>setAnnouncement({...announcement,pinned:event.target.checked})}/>E’lonni mahkamlash</label><button className="learning-tools-primary" type="submit">{editingAnnouncementId?"Saqlash":"E’lon yaratish"}</button>{editingAnnouncementId&&<button type="button" onClick={()=>{setEditingAnnouncementId("");setAnnouncement({title:"",message:"",pinned:false});}}>Bekor qilish</button>}</form></div><aside className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>CHIQISH</span><h2>E’lonlar</h2></div></div>{announcements.length===0?<p className="learning-tools-empty">E’lonlar yo‘q.</p>:<div className="learning-tools-list">{announcements.map((item)=><article key={item._id}><div>{item.pinned&&<span>Mahkamlangan</span>}<strong>{item.title}</strong><p>{item.message}</p></div><button type="button" onClick={()=>{setEditingAnnouncementId(item._id);setAnnouncement({title:item.title,message:item.message,pinned:item.pinned});}}>Tahrirlash</button><button type="button" onClick={()=>removeAnnouncement(item._id)}>O‘chirish</button></article>)}</div>}</aside></section>}
        </>}
        {status==="ready"&&courses.length===0&&<p className="learning-tools-empty">Avval kurs yarating.</p>}
      </main>
    </div>
  );
}
