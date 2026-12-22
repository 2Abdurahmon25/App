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
  { default: RefreshSession },
  { Announcement, CourseReview, LessonBookmark, Quiz, QuizAttempt },
  { getTeacherStudents },
  { signAccessToken },
] = await Promise.all([
  import("../app.js"),
  import("mongoose"),
  import("../models/Course.js"),
  import("../models/Enrollment.js"),
  import("../models/User.js"),
  import("../models/RefreshSession.js"),
  import("../models/Learning.js"),
  import("./teacherController.js"),
  import("../config/auth.js"),
]);

RefreshSession.findOne = () => ({
  select: () => ({
    lean: async () => ({ _id: "session-1" }),
  }),
});

const teacherId="64b100000000000000000001";
const secondTeacherId="64b100000000000000000009";
const adminId="64b100000000000000000008";
const studentId="64b100000000000000000002";
const courseId="64b100000000000000000010";
const quizId="64b100000000000000000020";
const lessonId="64b100000000000000000030";
const draftLessonId="64b100000000000000000031";
const familyId="learning-test-family";
const users=new Map();
let server,baseUrl;
let quiz;
let submittedAttempts=[];
const courseReviews=[];
let activeAttempt=null;
let expiredAttempts=0;
let failCountOnce=false;
let failFinalizeOnce=false;
let course;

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
  course={
    _id:courseId,id:courseId,title:"Test Course",status:"published",teacher:teacherId,
    curriculum:[{title:"Module",lessons:[
      {_id:lessonId,title:"Lesson",status:"published",durationMinutes:25},
      {_id:draftLessonId,title:"Draft Lesson",status:"draft"},
    ]}],
    async save(){},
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
  CourseReview.find=()=>({
    populate(){return this;},
    sort(){return this;},
    skip(){return this;},
    limit(){return this;},
    then(resolve,reject){return Promise.resolve(courseReviews).then(resolve,reject);},
  });
  CourseReview.countDocuments=async()=>courseReviews.length;
  CourseReview.findOneAndUpdate=(filter,update)=>({
    populate(){
      let review=courseReviews.find((item)=>
        String(item.course)===String(filter.course)
        && String(item.student)===String(filter.student));
      if(!review){
        review={_id:"64b100000000000000000080",course:filter.course,student:filter.student};
        courseReviews.push(review);
      }
      Object.assign(review,update.$set);
      return Promise.resolve(review);
    },
  });
  CourseReview.findOneAndDelete=async(filter)=>{
    const index=courseReviews.findIndex((item)=>
      String(item.course)===String(filter.course)
      && String(item.student)===String(filter.student));
    return index<0?null:courseReviews.splice(index,1)[0];
  };
  LessonBookmark.find=()=>({
    populate(){return this;},
    sort(){return this;},
    limit(){return Promise.resolve([]);},
  });
  QuizAttempt.countDocuments=async()=>{
    if(failCountOnce){
      failCountOnce=false;
      throw new Error("simulated database failure during attempt count");
    }
    return submittedAttempts.length+expiredAttempts;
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
    if(filter.status!=="active"||activeAttempt.status!=="active")return null;
    if(filter.$or){
      const currentLease=activeAttempt.submissionStartedAt;
      const staleLimit=filter.$or.find((condition)=>condition.submissionStartedAt?.$lte)?.submissionStartedAt.$lte;
      const isUnleased=!currentLease;
      const isStale=currentLease&&staleLimit&&new Date(currentLease)<=new Date(staleLimit);
      if(!isUnleased&&!isStale)return null;
      Object.assign(activeAttempt,values);
      return activeAttempt;
    }
    if(filter.submissionStartedAt instanceof Date
      && !(activeAttempt.submissionStartedAt instanceof Date
        && activeAttempt.submissionStartedAt.getTime()===filter.submissionStartedAt.getTime()))return null;
    if(values.status==="submitted"){
      if(failFinalizeOnce){
        failFinalizeOnce=false;
        throw new Error("simulated database failure during submission write");
      }
      Object.assign(activeAttempt,values);
      submittedAttempts.push(activeAttempt);
      const submitted=activeAttempt;
      activeAttempt=null;
      return submitted;
    }
    if(values.status==="expired"){
      Object.assign(activeAttempt,values);
      expiredAttempts+=1;
      const expired=activeAttempt;
      activeAttempt=null;
      return expired;
    }
    Object.assign(activeAttempt,values);
    return activeAttempt;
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

test("course reviews are public, enrollment-gated, validated, and removable by their author",async()=>{
  courseReviews.length=0;
  const publicReviews=await request(`/api/learning/courses/${courseId}/reviews`);
  assert.equal(publicReviews.status,200);
  assert.deepEqual((await publicReviews.json()).reviews,[]);

  const deniedRole=await request(`/api/learning/courses/${courseId}/reviews`,{
    method:"POST",
    id:teacherId,
    body:{rating:5,comment:"Helpful"},
  });
  assert.equal(deniedRole.status,403);

  const invalid=await request(`/api/learning/courses/${courseId}/reviews`,{
    method:"POST",
    id:studentId,
    body:{rating:6,comment:"Out of range"},
  });
  assert.equal(invalid.status,400);

  const saved=await request(`/api/learning/courses/${courseId}/reviews`,{
    method:"POST",
    id:studentId,
    body:{rating:5,comment:"  Helpful course  "},
  });
  assert.equal(saved.status,200);
  assert.equal((await saved.json()).review.comment,"Helpful course");
  assert.equal(courseReviews.length,1);

  const listed=await request(`/api/learning/courses/${courseId}/reviews`);
  assert.equal((await listed.json()).reviews.length,1);
  const removed=await request(`/api/learning/courses/${courseId}/reviews/mine`,{
    method:"DELETE",
    id:studentId,
  });
  assert.equal(removed.status,200);
  const missing=await request(`/api/learning/courses/${courseId}/reviews/mine`,{
    method:"DELETE",
    id:studentId,
  });
  assert.equal(missing.status,404);
});

test("students cannot access quizzes or learning tools attached to draft lessons",async()=>{
  quiz.lesson=draftLessonId;
  activeAttempt=null;

  const quizzes=await request(`/api/learning/courses/${courseId}/quizzes`,{id:studentId});
  assert.equal(quizzes.status,200);
  assert.equal((await quizzes.json()).quizzes.length,0);

  const quizDetail=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}`,{id:studentId});
  assert.equal(quizDetail.status,404);
  const start=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  assert.equal(start.status,404);
  const submit=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(submit.status,404);

  const discussion=await request(`/api/learning/courses/${courseId}/lessons/${draftLessonId}/discussions`,{id:studentId});
  assert.equal(discussion.status,403);
  const note=await request(`/api/learning/courses/${courseId}/lessons/${draftLessonId}/notes`,{method:"POST",id:studentId,body:{body:"private note"}});
  assert.equal(note.status,403);
  const bookmark=await request(`/api/learning/courses/${courseId}/lessons/${draftLessonId}/bookmark`,{method:"POST",id:studentId});
  assert.equal(bookmark.status,403);
  quiz.lesson=lessonId;
});

test("lesson updates only accept http and https video URLs",async()=>{
  for(const videoUrl of ["not-a-url","ftp://example.com/video.mp4","javascript:alert(1)"]){
    const response=await request(`/api/learning/courses/${courseId}/lessons/${lessonId}`,{
      method:"PATCH",
      id:teacherId,
      body:{videoUrl},
    });
    assert.equal(response.status,400,`expected ${videoUrl} to be rejected`);
  }

  for(const videoUrl of ["http://example.com/video.mp4","https://example.com/video.mp4"]){
    const response=await request(`/api/learning/courses/${courseId}/lessons/${lessonId}`,{
      method:"PATCH",
      id:teacherId,
      body:{videoUrl},
    });
    assert.equal(response.status,200);
    assert.equal(course.curriculum[0].lessons[0].videoUrl,videoUrl);
  }
});

test("lesson updates clear duration when it is null or empty",async()=>{
  for(const durationMinutes of [null,""]){
    course.curriculum[0].lessons[0].durationMinutes=25;
    const response=await request(`/api/learning/courses/${courseId}/lessons/${lessonId}`,{
      method:"PATCH",
      id:teacherId,
      body:{durationMinutes},
    });
    assert.equal(response.status,200);
    assert.equal(course.curriculum[0].lessons[0].durationMinutes,undefined);
  }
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

test("abandoned submission leases are recovered without resetting the original timer",async()=>{
  submittedAttempts=[];
  expiredAttempts=0;
  activeAttempt=null;
  quiz.allowRetry=true;
  quiz.maxAttempts=2;
  quiz.timeLimitMinutes=null;
  await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  activeAttempt.submissionStartedAt=new Date(Date.now()-3*60_000);

  const recovered=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  assert.equal(recovered.status,200);
  assert.equal((await recovered.json()).recovered,true);
  assert.equal(activeAttempt.submissionStartedAt,null);

  activeAttempt.submissionStartedAt=new Date(Date.now()-3*60_000);
  const submission=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(submission.status,201);
});

test("timed abandoned attempts expire and count toward retry limits",async()=>{
  submittedAttempts=[];
  expiredAttempts=0;
  activeAttempt=null;
  quiz.allowRetry=true;
  quiz.maxAttempts=1;
  quiz.timeLimitMinutes=1;
  await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  activeAttempt.startedAt=new Date(Date.now()-5*60_000);
  activeAttempt.submissionStartedAt=new Date(Date.now()-3*60_000);

  const recovered=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  assert.equal(recovered.status,409);
  assert.equal(expiredAttempts,1);
  const retry=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  assert.equal(retry.status,409);
});

test("database failures release submission leases for safe retry",async()=>{
  submittedAttempts=[];
  expiredAttempts=0;
  activeAttempt=null;
  quiz.allowRetry=true;
  quiz.maxAttempts=2;
  quiz.timeLimitMinutes=null;
  await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  failCountOnce=true;
  const failedCount=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(failedCount.status,500);
  assert.equal(activeAttempt.submissionStartedAt,null);

  failFinalizeOnce=true;
  const failedWrite=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(failedWrite.status,500);
  assert.equal(activeAttempt.submissionStartedAt,null);

  const retry=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[1]}});
  assert.equal(retry.status,201);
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

test("quiz authoring rejects malformed correct-answer indexes and accepts valid indexes",async()=>{
  const originalCreate=Quiz.create;
  const saved=[];
  Quiz.create=async(data)=>{
    saved.push(data);
    return {_id:"64b100000000000000000099",...data};
  };
  const endpoint=`/api/learning/courses/${courseId}/quizzes`;
  const makeQuestion=(fields)=>({
    title:"Validated quiz",
    questions:[{text:"Choose",type:"single",options:["A","B"],correctAnswerIndex:0,...fields}],
  });
  try {
    for (const invalidIndex of [-1,0.5,2,"1"]) {
      const response=await request(endpoint,{
        method:"POST",
        id:teacherId,
        body:makeQuestion({correctAnswerIndex:invalidIndex}),
      });
      assert.equal(response.status,400);
    }

    const invalidMultipleIndexes=[
      [],
      [0,0],
      [0.5],
      [-1],
      [2],
      [0,"1"],
    ];
    for (const correctAnswerIndexes of invalidMultipleIndexes) {
      const response=await request(endpoint,{
        method:"POST",
        id:teacherId,
        body:{
          title:"Validated quiz",
          questions:[{text:"Choose",type:"multiple",options:["A","B"],correctAnswerIndexes}],
        },
      });
      assert.equal(response.status,400);
    }

    const valid=await request(endpoint,{
      method:"POST",
      id:teacherId,
      body:{
        title:"Validated quiz",
        questions:[
          {text:"Single",type:"single",options:["A","B"],correctAnswerIndex:1},
          {text:"Multiple",type:"multiple",options:["A","B","C"],correctAnswerIndexes:[0,2]},
        ],
      },
    });
    assert.equal(valid.status,201);
    assert.equal(saved.length,1);
    assert.equal(saved[0].questions[0].options.filter((option)=>option.isCorrect).length,1);
    assert.deepEqual(saved[0].questions[1].options.flatMap((option,index)=>option.isCorrect?[index]:[]),[0,2]);
  } finally {
    Quiz.create=originalCreate;
  }
});

test("submission rejects malformed stored answer keys and empty multiple answers",async()=>{
  submittedAttempts=[];
  expiredAttempts=0;
  activeAttempt=null;
  quiz.allowRetry=true;
  quiz.maxAttempts=2;
  quiz.timeLimitMinutes=null;
  quiz.questions=[{
    text:"Broken",
    type:"multiple",
    points:1,
    options:[{text:"A",isCorrect:false},{text:"B",isCorrect:false}],
  }];
  await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/start`,{method:"POST",id:studentId});
  const malformed=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[[]]}});
  assert.equal(malformed.status,409);
  assert.equal(activeAttempt.status,"active");

  quiz.questions[0].options[0].isCorrect=true;
  const empty=await request(`/api/learning/courses/${courseId}/quizzes/${quizId}/attempts`,{method:"POST",id:studentId,body:{answers:[[]]}});
  assert.equal(empty.status,400);
  assert.equal(activeAttempt.status,"active");

  quiz.questions=[{
    _id:"64b100000000000000000041",
    text:"One",
    type:"single",
    points:2,
    explanation:"A one",
    correctAnswerIndex:1,
    options:[{text:"Wrong",isCorrect:false},{text:"Right",isCorrect:true}],
  }];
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
