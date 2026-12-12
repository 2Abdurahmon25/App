import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.JWT_ACCESS_SECRET = "test-only-signing-secret-with-32-bytes-minimum";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { default: Course },
  { default: Enrollment },
  { default: User },
  { Quiz, QuizAttempt },
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("../models/Course.js"),
  import("../models/Enrollment.js"),
  import("../models/User.js"),
  import("../models/Learning.js"),
  import("../config/auth.js"),
]);

const teacherId="64b100000000000000000001";
const studentId="64b100000000000000000002";
const courseId="64b100000000000000000010";
const quizId="64b100000000000000000020";
const lessonId="64b100000000000000000030";
const familyId="learning-test-family";
const users=new Map();
let server,baseUrl;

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
  createUser(studentId,"student");
  const course={
    _id:courseId,id:courseId,title:"Test Course",status:"published",teacher:teacherId,
    curriculum:[{title:"Module",lessons:[{_id:lessonId,title:"Lesson",status:"published"}]}],
  };
  User.findById=(id)=>({select(){return this;},then(resolve,reject){Promise.resolve(users.get(String(id))||null).then(resolve,reject);}});
  Course.findOne=async(filter)=>String(filter._id||filter)===courseId&&(!filter.teacher||String(filter.teacher)===teacherId?course:null);
  Course.findById=(id)=>({then(resolve,reject){Promise.resolve(String(id)===courseId?course:null).then(resolve,reject);}});
  Enrollment.findOne=async(filter)=>String(filter.student)===studentId&&String(filter.course)===courseId?{student:studentId,course:courseId}:null;
  const quiz={
    _id:quizId,id:quizId,course:courseId,lesson:lessonId,teacher:teacherId,title:"Secure Quiz",status:"published",
    passingScore:50,maxAttempts:2,
    questions:[
      {_id:"64b100000000000000000041",text:"One",type:"single",points:2,explanation:"A one",correctAnswerIndex:1,options:[{text:"Wrong",isCorrect:false,_id:"a"},{text:"Right",isCorrect:true,_id:"b"}]},
    ],
    toObject(){return {...this};},
  };
  Quiz.findOne=async(filter)=>String(filter._id||"")==quizId&&String(filter.course||"")==courseId&&(!filter.status||filter.status==="published")?quiz:null;
  Quiz.find=()=>({populate(){return this;},sort(){return this;},limit(){return Promise.resolve([quiz]);}});
  let attemptCount=0;
  QuizAttempt.countDocuments=async()=>attemptCount;
  QuizAttempt.find=()=>({populate(){return this;},sort(){return Promise.resolve([]);}});
  QuizAttempt.create=async(data)=>{attemptCount+=1;return {_id:"64b100000000000000000050",submittedAt:new Date(),...data};};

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
  const pass=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(pass.status,201);
  const passData=await pass.json();
  assert.equal(passData.attempt.score,100);
  assert.equal(passData.attempt.passed,true);
  const wrong=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[0]}});
  assert.equal(wrong.status,201);
  const limited=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(limited.status,409);
});
