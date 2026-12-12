import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.JWT_ACCESS_SECRET = "test-only-signing-secret-with-32-bytes-minimum";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { default: mongoose },
  { default: Course },
  { default: Enrollment },
  { default: User },
  { Announcement, LessonBookmark, Quiz, QuizAttempt },
  { getTeacherStudents },
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("mongoose"),
  import("../models/Course.js"),
  import("../models/Enrollment.js"),
  import("../models/User.js"),
  import("../models/Learning.js"),
  import("./teacherController.js"),
  import("../config/auth.js"),
]);

const teacherId="64b100000000000000000001";
const secondTeacherId="64b100000000000000000009";
const adminId="64b100000000000000000008";
const studentId="64b100000000000000000002";
const courseId="64b100000000000000000010";
const quizId="64b100000000000000000020";
const lessonId="64b100000000000000000030";
const familyId="learning-test-family";
const users=new Map();
let server,baseUrl;
let quiz;
let submittedAttempts=[];
let activeAttempt=null;

function createUser(id,role) {
  users.set(id,{ _id:id,id,name:role,email:`${role}@example.com`,role,emailVerified:true,refreshTokens:[{familyId,expiresAt:new Date(Date.now()+60000),revokedAt:null}]});
}
function bearer(id) { return `Bearer ${signAccessToken(users.get(id),familyId)}`; }

async function request(path,{method="GET",id,body}={}) {
  const headers=id?{Authorization:bearer(id)}:{};
  let requestBody;
  if(body!==undefined){headers["Content-Type"]="application/json";requestBody=JSON.stringify(body);}
  return fetch(`${baseUrl}${path}`,{method,headers,...(requestBody!==undefined?{body:requestBody}:{})});
}

before(async()=>{
  createUser(teacherId,"teacher");
  createUser(secondTeacherId,"teacher");
  createUser(adminId,"admin");
  mongoose.connection.readyState=1;
  createUser(studentId,"student");
  const course={
    _id:courseId,id:courseId,title:"Test Course",status:"published",teacher:teacherId,
    curriculum:[{title:"Module",lessons:[{_id:lessonId,title:"Lesson",status:"published"}]}],
  };
  User.findById=(id)=>({select(){return this;},then(resolve,reject){Promise.resolve(users.get(String(id))||null).then(resolve,reject);}});
  Course.findOne=async(filter)=>{
    if(String(filter._id||filter)!==courseId)return null;
    if(filter.teacher&&String(filter.teacher)!==teacherId)return null;
    return course;
  };
  Course.findById=(id)=>({then(resolve,reject){Promise.resolve(String(id)===courseId?course:null).then(resolve,reject);}});
  Course.find=(filter)=>{
    const items=filter&&filter._id?[]:[course];
    return {select(){return this;},sort(){return this;},then(resolve,reject){Promise.resolve(items).then(resolve,reject);}};
  };
  Enrollment.findOne=async(filter)=>String(filter.student)===studentId&&String(filter.course)===courseId?{student:studentId,course:courseId}:null;
  Enrollment.countDocuments=async()=>1;
  quiz={
    _id:quizId,id:quizId,course:courseId,lesson:lessonId,teacher:teacherId,title:"Secure Quiz",status:"published",
    passingScore:50,maxAttempts:2,allowRetry:true,timeLimitMinutes:null,
    questions:[
      {_id:"64b100000000000000000041",text:"One",type:"single",points:2,explanation:"A one",correctAnswerIndex:1,options:[{text:"Wrong",isCorrect:false,_id:"a"},{text:"Right",isCorrect:true,_id:"b"}]},
    ],
    toObject(){return {...this};},
  };
  Quiz.findOne=async(filter)=>String(filter._id||"")==quizId&&String(filter.course||"")==courseId&&(!filter.status||filter.status==="published")?quiz:null;
  Quiz.find=()=>({
    populate(){return this;},
    sort(){return this;},
    limit(){return this;},
    then(resolve,reject){return Promise.resolve([quiz]).then(resolve,reject);},
  });
  Enrollment.find=()=>({
    populate(){return this;},
    sort(){return this;},
    skip(){return this;},
    limit(){return this;},
    then(resolve,reject){
      return Promise.resolve([{
      _id:"64b100000000000000000060",
      student:studentId,
      course,
      completedLessons:[],
      progressPercent:0,
      activityLog:[],
      enrolledAt:new Date(),
      lastAccessedAt:new Date(),
      }]).then(resolve,reject);
    },
  });
  Announcement.find=()=>({
    populate(){return this;},
    sort(){return this;},
    limit(){return Promise.resolve([]);},
  });
  LessonBookmark.find=()=>({
    populate(){return this;},
    sort(){return this;},
    limit(){return Promise.resolve([]);},
  });
  QuizAttempt.countDocuments=async(filter)=>{
    if(filter.status==="submitted")return submittedAttempts.length;
    return submittedAttempts.length;
  };
  QuizAttempt.find=(filter)=>{
    const items=filter?.status==="submitted"?submittedAttempts:[];
    return {populate(){return this;},sort(){return this;},limit(){return Promise.resolve(items);}};
  };
  QuizAttempt.findOne=async(filter)=>{
    if(filter.status?.$in?.includes?.("active")||filter.status==="active")return activeAttempt;
    return null;
  };
  QuizAttempt.findOneAndUpdate=async(filter,update)=>{
    if(!activeAttempt)return null;
    const values=update.$set||update;
    if(filter.status==="active"&&activeAttempt.status==="submitting")return null;
    if(filter.status==="submitting"&&activeAttempt.status!=="submitting")return null;
    if(filter.status==="active"||filter.status==="submitting"){
      if(values.status==="submitting"){
        activeAttempt.status="submitting";
        return activeAttempt;
      }
      if(values.status==="expired"){
        activeAttempt.status="expired";
        const expired=activeAttempt;
        activeAttempt=null;
        return expired;
      }
      if(values.status==="active"){
        activeAttempt.status="active";
        return activeAttempt;
      }
      if(values.status==="submitted"){
        Object.assign(activeAttempt,values);
        submittedAttempts.push(activeAttempt);
        const submitted=activeAttempt;
        activeAttempt=null;
        return submitted;
      }
    }
    return null;
  };
  QuizAttempt.create=async(data)=>{
    if(data.status==="active"&&activeAttempt){
      const duplicate=new Error("duplicate active attempt");
      duplicate.code=11000;
      throw duplicate;
    }
    const attempt={_id:"64b100000000000000000050",submittedAt:new Date(),...data};
    if(data.status==="active"){activeAttempt=attempt;}
    else{submittedAttempts.push(attempt);}
    return attempt;
  };

  server=app.listen(0,"127.0.0.1");
  await new Promise((resolve)=>server.once("listening",resolve));
  baseUrl=`http://127.0.0.1:${server.address().port}`;
});

after(async()=>{if(server)await new Promise((resolve)=>server.close(resolve));});

test("quiz fetch protects answer keys and enforces enrollment",async()=>{
  const blocked=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}`,{id:teacherId});
  assert.equal(blocked.status,403);
  const response=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}`,{id:studentId});
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.quiz.questions[0].correctAnswerIndex,undefined);
  assert.equal(data.quiz.questions[0].options[0].isCorrect,undefined);
});

test("quiz submission is scored on the server and respects attempt limits",async()=>{
  submittedAttempts=[];
  activeAttempt=null;
  quiz.allowRetry=true;
  quiz.maxAttempts=2;
  quiz.timeLimitMinutes=null;
  const start=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  assert.equal(start.status,201);

  const pass=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(pass.status,201);
  const passData=await pass.json();
  assert.equal(passData.attempt.score,100);
  assert.equal(passData.attempt.passed,true);

  const secondStart=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  assert.equal(secondStart.status,201);
  const wrong=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[0]}});
  assert.equal(wrong.status,201);
  const limited=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(limited.status,409);
});

test("direct submission is rejected without an active attempt",async()=>{
  submittedAttempts=[];
  activeAttempt=null;
  quiz.allowRetry=true;
  quiz.maxAttempts=3;
  quiz.timeLimitMinutes=null;
  const direct=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(direct.status,409);
});

test("simultaneous submissions cannot create duplicate attempts",async()=>{
  submittedAttempts=[];
  activeAttempt=null;
  quiz.allowRetry=true;
  quiz.maxAttempts=3;
  quiz.timeLimitMinutes=null;
  await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  const responses=await Promise.all([
    request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}}),
    request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}}),
  ]);
  const statuses=responses.map((response)=>response.status).sort();
  assert.deepEqual(statuses,[201,409]);
  assert.equal(submittedAttempts.length,1);
});

test("simultaneous start requests create only one active attempt",async()=>{
  submittedAttempts=[];
  activeAttempt=null;
  quiz.allowRetry=true;
  quiz.maxAttempts=3;
  quiz.timeLimitMinutes=null;
  const responses=await Promise.all([
    request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId}),
    request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId}),
  ]);
  const statuses=responses.map((response)=>response.status).sort();
  assert.equal(statuses.filter((status)=>status===201).length,1);
  assert.ok(statuses.includes(200)||statuses.includes(409));
});

test("student dashboard and quiz list reuse answer-key sanitization",async()=>{
  const dashboard=await request("/api/enrollments/dashboard",{id:studentId});
  assert.equal(dashboard.status,200);
  const data=await dashboard.json();
  assert.equal(data.availableQuizzes[0].questions[0].correctAnswerIndex,undefined);
  assert.equal(data.availableQuizzes[0].questions[0].options[0].isCorrect,undefined);

  const quizList=await request(`/api/learning/courses/${courseId}/quizzes`,{id:studentId});
  assert.equal(quizList.status,200);
  const quizData=await quizList.json();
  assert.equal(quizData.quizzes[0].questions[0].correctAnswerIndex,undefined);
});

test("allowRetry and maxAttempts are enforced server-side",async()=>{
  submittedAttempts=[];
  activeAttempt=null;
  quiz.allowRetry=false;
  quiz.maxAttempts=3;

  await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  const first=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(first.status,201);

  const retry=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(retry.status,409);
});

test("server-side time limits reject expired attempts",async()=>{
  submittedAttempts=[];
  quiz.allowRetry=true;
  quiz.maxAttempts=3;
  quiz.timeLimitMinutes=1;
  activeAttempt={_id:"64b100000000000000000070",startedAt:new Date(Date.now()-5*60000),status:"active"};

  const expired=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(expired.status,410);
});

test("teacher, student, and admin authorization is enforced",async()=>{
  const studentManage=await request(`/api/learning/courses/${courseId}/quizzes/manage`,{id:studentId});
  assert.equal(studentManage.status,403);
  const teacherManage=await request(`/api/learning/courses/${courseId}/quizzes/manage`,{id:teacherId});
  assert.equal(teacherManage.status,200);
  const adminManage=await request(`/api/learning/courses/${courseId}/quizzes/manage`,{id:adminId});
  assert.equal(adminManage.status,200);

  const otherTeacherQuiz=await request(`/api/learning/courses/${courseId}/quizzes`,{method:"POST",id:secondTeacherId,body:{
    title:"Unauthorized",passingScore:50,maxAttempts:1,status:"draft",questions:[{
      text:"Question",type:"single",options:[{text:"A"},{text:"B"}],correctAnswerIndex:0,points:1,
    }],
  }});
  assert.equal(otherTeacherQuiz.status,404);
});

test("teacher student listing uses counted MongoDB pagination",async()=>{
  let payload;
  const req={user:{role:"teacher",id:teacherId},query:{page:"1",limit:"10"}};
  const res={
    status(code){this.statusCode=code;return this;},
    json(data){payload=data;return data;},
  };
  await getTeacherStudents(req,res,(error)=>{throw error;});
  assert.equal(res.statusCode,undefined);
  assert.equal(payload.pagination.total,1);
  assert.equal(payload.pagination.limit,10);
  assert.equal(payload.students.length,1);
});
