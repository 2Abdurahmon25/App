import { useEffect, useState } from "react";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import { getManagedCourses } from "../api/courses.js";
import SafeMarkdown from "../components/SafeMarkdown.jsx";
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
    explanation:"",
    points:1,
  }],
};

export default function TeacherLearningTools() {
  const { request } = useAuth();
  const { t } = usePreferences();
  const [courses,setCourses]=useState([]);
  const [courseId,setCourseId]=useState("");
  const [tab,setTab]=useState("lessons");
  const [quizPreview, setQuizPreview] = useState(false);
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
  const [selectedLessonKey,setSelectedLessonKey]=useState("");
  const [lessonEditorMode,setLessonEditorMode]=useState("write");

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
    setSelectedLessonKey("");
  }

  function selectLesson(event) {
    const key=event.target.value;
    setSelectedLessonKey(key);
    if(!key){setLesson(null);return;}
    const [moduleIndex,lessonIndex]=key.split(":").map(Number);
    const selected=courses.find((item)=>String(item._id||item.id)===courseId)?.curriculum?.[moduleIndex]?.lessons?.[lessonIndex];
    setLesson(selected ? {...selected,resources:Array.isArray(selected.resources)?selected.resources:[]} : null);
  }

  async function saveLesson(event) {
    event.preventDefault();
    if(!lesson?._id)return;
    try {
      const data = await updateLesson(request,courseId,lesson._id,{
        title:lesson.title,
        description:lesson.description||"",
        durationMinutes:lesson.durationMinutes ?? null,
        learningObjectives:lesson.learningObjectives||[],
        content:lesson.content||"",
        videoUrl:lesson.videoUrl||"",
        practiceInstructions:lesson.practiceInstructions||"",
        takeaways:lesson.takeaways||[],
        resources:lesson.resources||[],
        status:lesson.status||"draft",
        isFreePreview:lesson.isFreePreview===true,
      });
      const savedLesson = data.lesson || lesson;
      setLesson({
        ...savedLesson,
        resources:Array.isArray(savedLesson.resources)?savedLesson.resources:[],
      });
      setCourses((current) => current.map((course) => (
        String(course._id||course.id) === courseId
          ? {
              ...course,
              curriculum:(course.curriculum||[]).map((module) => ({
                ...module,
                lessons:(module.lessons||[]).map((item) => (
                  String(item._id) === String(savedLesson._id)
                    ? {
                        ...item,
                        ...savedLesson,
                        resources:Array.isArray(savedLesson.resources)?savedLesson.resources:[]
                      }
                    : item
                )),
              })),
            }
          : course
      )));
      setMessage(t("learningTools.lessonSaved"));
    } catch(requestError) { setError(requestError.message); }
  }

  function updateQuestion(index,field,value) {
    setQuiz((current)=>({...current,questions:current.questions.map((item,itemIndex)=>itemIndex===index?{...item,[field]:value}:item)}));
  }

  function updateQuestionType(index,type) {
    setQuiz((current)=>({...current,questions:current.questions.map((item,itemIndex)=>{
      if(itemIndex!==index)return item;
      const question={...item,type};
      delete question.correctAnswerIndex;
      delete question.correctAnswerIndexes;
      delete question.correctBooleanAnswer;
      if(type==="multiple")question.correctAnswerIndexes=[0];
      else if(type==="boolean")question.correctBooleanAnswer=true;
      else question.correctAnswerIndex=0;
      return question;
    })}));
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
      const options=item.options.filter((_,currentIndex)=>currentIndex!==optionIndex);
      const nextQuestion={...item,options};
      if(item.type==="single"){
        if(item.correctAnswerIndex===optionIndex)nextQuestion.correctAnswerIndex=0;
        else if(item.correctAnswerIndex>optionIndex)nextQuestion.correctAnswerIndex-=1;
      }else if(item.type==="multiple"){
        nextQuestion.correctAnswerIndexes=(item.correctAnswerIndexes||[])
          .filter((answerIndex)=>answerIndex!==optionIndex)
          .map((answerIndex)=>answerIndex>optionIndex?answerIndex-1:answerIndex);
      }
      return nextQuestion;
    })}));
  }

  function addQuestion() {
    setQuiz((current)=>({...current,questions:[...current.questions,{text:"",type:"single",options:[{text:""},{text:""}],correctAnswerIndex:0,explanation:"",points:1}]}));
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
      lesson:typeof item.lesson==="object"?item.lesson?._id||"":item.lesson||"",
      questions:(item.questions||[]).map((question)=>{
        const type=question.type||"single";
        const normalizedQuestion={
          text:question.text||"",
          type,
          options:(question.options||[]).map((option)=>({text:option.text||""})),
          correctAnswerIndex:question.correctAnswerIndex,
          correctAnswerIndexes:(question.options||[]).map((option,index)=>option.isCorrect?index:null).filter((value)=>value!==null),
          correctBooleanAnswer:question.correctBooleanAnswer,
          explanation:question.explanation||"",
          points:question.points||1,
        };
        const {correctAnswerIndex,correctAnswerIndexes,correctBooleanAnswer,...fields}=normalizedQuestion;
        return {
          ...fields,
          ...(type==="multiple"?{correctAnswerIndexes}:{}),
          ...(type==="boolean"?{correctBooleanAnswer}:{}),
          ...(type==="single"?{correctAnswerIndex}:{}),
        };
      }),
    });
  }

  async function saveQuiz(event) {
    event.preventDefault();
    try {
      await saveManagedQuiz(request,courseId,editingQuizId,{
        ...quiz,
        questions:quiz.questions.map((question)=>{
          const {correctAnswerIndex,correctAnswerIndexes,correctBooleanAnswer,...fields}=question;
          return {
            ...fields,
            ...(question.type==="multiple"?{correctAnswerIndexes}:{}),
            ...(question.type==="boolean"?{correctBooleanAnswer}:{}),
            ...(question.type==="single"?{correctAnswerIndex}:{}),
          };
        }),
        timeLimitMinutes:quiz.timeLimitMinutes?Number(quiz.timeLimitMinutes):null,
        passingScore:Number(quiz.passingScore),
        maxAttempts:Number(quiz.maxAttempts),
      });
      setMessage(editingQuizId?t("learningTools.quizUpdated"):t("learningTools.quizCreated"));
      setEditingQuizId(""); setQuiz(emptyQuiz);
      await loadCourseData(courseId);
    } catch(requestError) { setError(requestError.message); }
  }

  async function removeQuiz(id) {
    if(!window.confirm(t("learningTools.deleteQuizConfirm")))return;
    try {
      await deleteManagedQuiz(request,courseId,id);
      setMessage(t("learningTools.quizDeleted"));
      await loadCourseData(courseId);
    } catch(requestError) { setError(requestError.message); }
  }

  async function saveCourseAnnouncement(event) {
    event.preventDefault();
    try {
      await saveAnnouncement(request,courseId,editingAnnouncementId,announcement);
      setMessage(editingAnnouncementId?t("learningTools.announcementUpdated"):t("learningTools.announcementCreated"));
      setEditingAnnouncementId(""); setAnnouncement({title:"",message:"",pinned:false});
      await loadCourseData(courseId);
    } catch(requestError) { setError(requestError.message); }
  }

  async function removeAnnouncement(id) {
    if(!window.confirm(t("learningTools.deleteAnnouncementConfirm")))return;
    try {
      await deleteAnnouncement(request,courseId,id);
      await loadCourseData(courseId);
      setMessage(t("learningTools.announcementDeleted"));
    } catch(requestError) { setError(requestError.message); }
  }

  const selectedCourse=courses.find((item)=>String(item._id||item.id)===courseId);
  const lessonOptions=(selectedCourse?.curriculum||[]).flatMap((module,moduleIndex)=>(module.lessons||[]).map((item,lessonIndex)=>({item,moduleIndex,lessonIndex,label:item.title||`Dars ${lessonIndex+1}`})));

  return (
    <div className="learning-tools-page">
      <DashboardSidebar activeItem="learning-tools"/>
      <main className="learning-tools-main">
        <header className="learning-tools-heading"><div><span>{t("learningTools.workspace")}</span><h1>{t("learningTools.title")}</h1><p>{t("learningTools.description")}</p></div>
          <label>{t("learningTools.course")}<select value={courseId} onChange={chooseCourse}><option value="" disabled>{t("learningTools.chooseCourse")}</option>{courses.map((item)=><option key={item._id} value={item._id}>{item.title}</option>)}</select></label>
        </header>
        {status==="loading"&&<p>{t("shared.loading")}</p>}
        {error&&<p className="learning-tools-error" role="alert">{error}</p>}
        {message&&<p className="learning-tools-success" role="status">{message}</p>}
        {status==="ready"&&courses.length>0&&<>
          <nav className="learning-tools-tabs" aria-label={t("learningTools.title")}>{["lessons","quizzes","announcements"].map((item)=><button type="button" key={item} className={tab===item?"active":""} onClick={()=>setTab(item)}>{t(`learningTools.${item}`)}</button>)}</nav>

          {tab==="lessons"&&<section className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>{t("learningTools.lessonEdit")}</span><h2>{t("learningTools.material")}</h2></div><select aria-label={t("learningTools.chooseLesson")} onChange={selectLesson} value={selectedLessonKey}><option value="" disabled>{t("learningTools.chooseLesson")}</option>{lessonOptions.map(({item,moduleIndex,lessonIndex,label})=><option key={item._id||`${moduleIndex}:${lessonIndex}`} value={`${moduleIndex}:${lessonIndex}`}>{label}</option>)}</select></div>
            {lesson?<form onSubmit={saveLesson} className="lesson-editor"><label>{t("learningTools.titleField")}<input required value={lesson.title||""} onChange={(event)=>setLesson({...lesson,title:event.target.value})}/></label><label>{t("learningTools.descriptionField")}<textarea rows={3} value={lesson.description||""} onChange={(event)=>setLesson({...lesson,description:event.target.value})}/></label>            <div className="lesson-editor-format"><label>{t("learningTools.content")}<textarea rows={12} value={lesson.content||""} onChange={(event)=>setLesson({...lesson,content:event.target.value})}/></label><small>{t("learningTools.markdownHint")}</small><div className="lesson-editor-preview-toggle" role="group" aria-label={t("learningTools.previewMode")}><button type="button" className={lessonEditorMode==="write"?"active":""} onClick={()=>setLessonEditorMode("write")}>{t("learningTools.write")}</button><button type="button" className={lessonEditorMode==="preview"?"active":""} onClick={()=>setLessonEditorMode("preview")}>{t("learningTools.preview")}</button></div>{lessonEditorMode==="preview"&&<div className="lesson-editor-preview"><SafeMarkdown>{lesson.content}</SafeMarkdown>{lesson.practiceInstructions&&<section><h3>{t("learningTools.practice")}</h3><SafeMarkdown>{lesson.practiceInstructions}</SafeMarkdown></section>}</div>}</div><label>{t("learningTools.videoUrl")}<input type="url" value={lesson.videoUrl||""} onChange={(event)=>setLesson({...lesson,videoUrl:event.target.value})}/></label><label>{t("learningTools.practice")}<textarea rows={4} value={lesson.practiceInstructions||""} onChange={(event)=>setLesson({...lesson,practiceInstructions:event.target.value})}/></label><label>{t("learningTools.duration")}<input type="number" min="1" max="1440" value={lesson.durationMinutes??""} onChange={(event)=>setLesson({...lesson,durationMinutes:event.target.value?Number(event.target.value):null})}/></label><label>{t("learningTools.status")}<select value={lesson.status||"draft"} onChange={(event)=>setLesson({...lesson,status:event.target.value})}><option value="draft">{t("shared.draft")}</option><option value="published">{t("shared.published")}</option></select></label><label className="checkbox-label"><input type="checkbox" checked={lesson.isFreePreview===true} onChange={(event)=>setLesson({...lesson,isFreePreview:event.target.checked})}/>{t("learningTools.freePreview")}</label><fieldset><legend>{t("learningTools.externalResources")}</legend>{(lesson.resources||[]).map((resource,index)=><div className="resource-editor" key={index}><input aria-label={t("learningTools.resourceName")} placeholder={t("learningTools.resourceName")} value={resource.name||""} onChange={(event)=>setLesson({...lesson,resources:lesson.resources.map((item,itemIndex)=>itemIndex===index?{...item,name:event.target.value}:item)})}/><input aria-label={t("learningTools.resourceUrl")} type="url" placeholder="https://..." value={resource.url||""} onChange={(event)=>setLesson({...lesson,resources:lesson.resources.map((item,itemIndex)=>itemIndex===index?{...item,url:event.target.value}:item)})}/><button type="button" onClick={()=>setLesson({...lesson,resources:lesson.resources.filter((_,itemIndex)=>itemIndex!==index)})}>{t("shared.remove")}</button></div>)}<button type="button" onClick={()=>setLesson({...lesson,resources:[...(lesson.resources||[]),{name:"",description:"",type:"documentation",url:""}]})}>{t("learningTools.addResource")}</button></fieldset><button className="learning-tools-primary" type="submit">{t("learningTools.saveLesson")}</button></form>:<p className="learning-tools-empty">{t("learningTools.selectLesson")}</p>}
          </section>}

          {tab==="quizzes"&&<section className="learning-tools-grid"><div className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>{t("learningTools.quizList")}</span><h2>{editingQuizId?t("learningTools.editQuiz"):t("learningTools.newQuiz")}</h2></div><button type="button" onClick={()=>setQuizPreview((p)=>!p)}>{quizPreview?"Tahrirlashga qaytish":"Ko‘rib chiqish (Preview)"}</button></div>{quizPreview ? (<div className="quiz-preview-box"><h3>{quiz.title || "Nomsiz test"}</h3><p>{quiz.description}</p><p><small>{quiz.questions.length} savol · {quiz.timeLimitMinutes ? `${quiz.timeLimitMinutes} daqiqa` : "Cheklanmagan"} · O‘tish bali: {quiz.passingScore || 0}%</small></p>{quiz.questions.map((q, i) => (<div key={i} className="quiz-preview-q"><strong>{i + 1}. {q.text || "Savol matni"} ({q.points} ball)</strong>{q.type === "boolean" ? (<p>Variantlar: Ha / Yo‘q</p>) : (<ul>{q.options.map((o, oi) => <li key={oi}>{o.text || `Variant ${oi + 1}`}</li>)}</ul>)}</div>))}</div>) : (<form className="quiz-editor" onSubmit={saveQuiz}><div className="quiz-meta"><label>{t("learningTools.titleField")}<input required value={quiz.title} onChange={(event)=>setQuiz({...quiz,title:event.target.value})}/></label><label>{t("learningTools.descriptionField")}<textarea rows={2} value={quiz.description} onChange={(event)=>setQuiz({...quiz,description:event.target.value})}/></label><label>{t("learningTools.lesson")}<select value={quiz.lesson||""} onChange={(event)=>setQuiz({...quiz,lesson:event.target.value})}><option value="">{t("learningTools.courseGeneral")}</option>{lessonOptions.map(({item})=><option key={item._id} value={item._id}>{item.title}</option>)}</select></label><label>{t("learningTools.passingScore")}<input type="number" min="0" max="100" value={quiz.passingScore} onChange={(event)=>setQuiz({...quiz,passingScore:event.target.value})}/></label><label>{t("learningTools.timeLimit")}<input type="number" min="1" value={quiz.timeLimitMinutes} onChange={(event)=>setQuiz({...quiz,timeLimitMinutes:event.target.value})}/></label><label>{t("learningTools.maxAttempts")}<input type="number" min="1" max="100" value={quiz.maxAttempts} onChange={(event)=>setQuiz({...quiz,maxAttempts:event.target.value})}/></label><label>{t("learningTools.status")}<select value={quiz.status} onChange={(event)=>setQuiz({...quiz,status:event.target.value})}><option value="draft">{t("shared.draft")}</option><option value="published">{t("shared.published")}</option></select></label><label className="checkbox-label"><input type="checkbox" checked={quiz.allowRetry} onChange={(event)=>setQuiz({...quiz,allowRetry:event.target.checked})}/>{t("learningTools.allowRetry")}</label></div>
              {quiz.questions.map((question,index)=><fieldset className="quiz-question-editor" key={index}><legend>{t("learningTools.question")} {index+1}</legend><label>{t("learningTools.content")}<textarea required rows={2} value={question.text} onChange={(event)=>updateQuestion(index,"text",event.target.value)}/></label><div className="question-settings"><label>{t("learningTools.questionType")}<select value={question.type} onChange={(event)=>updateQuestionType(index,event.target.value)}><option value="single">{t("learningTools.singleAnswer")}</option><option value="multiple">{t("learningTools.multipleAnswers")}</option><option value="boolean">{t("learningTools.boolean")}</option></select></label><label>{t("learningTools.points")}<input type="number" min="0" max="1000" value={question.points} onChange={(event)=>updateQuestion(index,"points",Number(event.target.value))}/></label></div>{question.type==="boolean"?<label><input type="checkbox" checked={question.correctBooleanAnswer} onChange={(event)=>updateQuestion(index,"correctBooleanAnswer",event.target.checked)}/>{t("learningTools.answerTrue")}</label>:<div className="option-list">{question.options.map((option,optionIndex)=><div key={optionIndex}><input required value={option.text} onChange={(event)=>updateOption(index,optionIndex,event.target.value)}/>{question.type==="single"?<label><input type="radio" name={`correct-${index}`} checked={question.correctAnswerIndex===optionIndex} onChange={()=>updateQuestion(index,"correctAnswerIndex",optionIndex)}/>{t("learningTools.correct")}</label>:<label><input type="checkbox" checked={(question.correctAnswerIndexes||[]).includes(optionIndex)} onChange={(event)=>{const selected=new Set(question.correctAnswerIndexes||[]);event.target.checked?selected.add(optionIndex):selected.delete(optionIndex);updateQuestion(index,"correctAnswerIndexes",[...selected]);}}/>{t("learningTools.correct")}</label>}<button type="button" aria-label={t("shared.remove")} onClick={()=>removeOption(index,optionIndex)} disabled={question.options.length<=2}>×</button></div>)}<button type="button" onClick={()=>addOption(index)}>{t("learningTools.addOption")}</button></div>}<label>{t("learningTools.explanation")}<textarea rows={2} value={question.explanation} onChange={(event)=>updateQuestion(index,"explanation",event.target.value)}/></label><button type="button" className="question-remove" onClick={()=>setQuiz({...quiz,questions:quiz.questions.filter((_,itemIndex)=>itemIndex!==index)})} disabled={quiz.questions.length===1}>{t("learningTools.removeQuestion")}</button></fieldset>)}
              <div className="quiz-editor-actions"><button type="button" onClick={addQuestion}>{t("learningTools.addQuestion")}</button><button className="learning-tools-primary" type="submit">{editingQuizId?t("learningTools.saveQuiz"):t("learningTools.createQuiz")}</button>{editingQuizId&&<button type="button" onClick={()=>{setEditingQuizId("");setQuiz(emptyQuiz);}}>{t("shared.cancel")}</button>}</div></form>)}</div>
            <aside className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>{t("learningTools.existingQuizzes")}</span><h2>{t("learningTools.quizzes")}</h2></div></div>{quizzes.length===0?<p className="learning-tools-empty">{t("learningTools.noQuizzes")}</p>:<div className="learning-tools-list">{quizzes.map((item)=><article key={item._id}><div><strong>{item.title}</strong><span>{item.status==="draft"?t("shared.draft"):t("shared.published")} · {item.questions?.length||0} {t("learningTools.question")}</span></div><button type="button" onClick={()=>editQuiz(item)}>{t("learningTools.edit")}</button><button type="button" onClick={()=>removeQuiz(item._id)}>{t("learning.delete")}</button></article>)}</div>}</aside>
          </section>}

          {tab==="announcements"&&<section className="learning-tools-grid"><div className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>{t("learningTools.announcementTitle")}</span><h2>{editingAnnouncementId?t("learningTools.edit"):t("learningTools.newAnnouncement")}</h2></div></div><form className="announcement-editor" onSubmit={saveCourseAnnouncement}><label>{t("learningTools.titleField")}<input required value={announcement.title} onChange={(event)=>setAnnouncement({...announcement,title:event.target.value})}/></label><label>{t("learningTools.message")}<textarea required rows={8} value={announcement.message} onChange={(event)=>setAnnouncement({...announcement,message:event.target.value})}/></label><label className="checkbox-label"><input type="checkbox" checked={announcement.pinned} onChange={(event)=>setAnnouncement({...announcement,pinned:event.target.checked})}/>{t("learningTools.pinAnnouncement")}</label><button className="learning-tools-primary" type="submit">{editingAnnouncementId?t("shared.save"):t("learningTools.createAnnouncement")}</button>{editingAnnouncementId&&<button type="button" onClick={()=>{setEditingAnnouncementId("");setAnnouncement({title:"",message:"",pinned:false});}}>{t("shared.cancel")}</button>}</form></div><aside className="learning-tools-panel"><div className="learning-tools-panel-heading"><div><span>{t("learningTools.announcements")}</span><h2>{t("learningTools.announcements")}</h2></div></div>{announcements.length===0?<p className="learning-tools-empty">{t("learningTools.noAnnouncements")}</p>:<div className="learning-tools-list">{announcements.map((item)=><article key={item._id}><div>{item.pinned&&<span>{t("learningTools.pinned")}</span>}<strong>{item.title}</strong><p>{item.message}</p></div><button type="button" onClick={()=>{setEditingAnnouncementId(item._id);setAnnouncement({title:item.title,message:item.message,pinned:item.pinned});}}>{t("learningTools.edit")}</button><button type="button" onClick={()=>removeAnnouncement(item._id)}>{t("learning.delete")}</button></article>)}</div>}</aside></section>}
        </>}
        {status==="ready"&&courses.length===0&&<p className="learning-tools-empty">{t("learningTools.createCourseFirst")}</p>}
      </main>
    </div>
  );
}
