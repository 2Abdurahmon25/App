import {createHmac,randomInt} from "node:crypto";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import User from "../models/User.js";
import {QuizAttempt} from "../models/Learning.js";
import transporter from "../config/nodemailer.js";
const digest=(code)=>createHmac("sha256",process.env.TELEGRAM_BOT_API_SECRET).update(code).digest("hex");
const publicUser=(u)=>({id:String(u._id),name:u.name,email:u.email,role:u.role==="instructor"?"teacher":u.role,language:u.profile?.language||"uz"});
export async function requestLink(req,res){
 const email=String(req.body?.email||"").trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({message:"Enter a valid email address."});
 const user=await User.findOne({email}).select("+telegramId +telegramLinkCodeHash +telegramLinkExpiresAt +telegramLinkAttempts +telegramLinkLastSentAt");
 const generic={message:"If an eligible Academia account exists, a verification code has been sent."};
 if(!user||!user.emailVerified||(user.telegramId&&user.telegramId!==req.telegramId))return res.json(generic);
 if(user.telegramLinkLastSentAt&&Date.now()-user.telegramLinkLastSentAt.getTime()<60000)return res.json(generic);
 const code=String(randomInt(100000,1000000));user.telegramLinkCodeHash=digest(code);user.telegramLinkExpiresAt=new Date(Date.now()+600000);user.telegramLinkAttempts=0;user.telegramLinkLastSentAt=new Date();await user.save();
 try{await transporter.sendMail({from:process.env.EMAIL_USER,to:user.email,subject:"Academia Telegram verification",text:"Your Academia Telegram verification code is "+code+". It expires in 10 minutes. If you did not request this, ignore this email."});}
 catch{await User.updateOne({_id:user._id},{$unset:{telegramLinkCodeHash:1,telegramLinkExpiresAt:1}});return res.status(503).json({message:"Email delivery is temporarily unavailable."});}
 return res.json(generic);
}
export async function verifyLink(req,res){
 const email=String(req.body?.email||"").trim().toLowerCase(),code=String(req.body?.code||"").trim(),language=["uz","ru","en"].includes(req.body?.language)?req.body.language:"uz";
 if(!/^\d{6}$/.test(code))return res.status(400).json({message:"Enter the 6-digit code."});
 const user=await User.findOne({email}).select("+telegramId +telegramLinkCodeHash +telegramLinkExpiresAt +telegramLinkAttempts");
 if(!user||!user.emailVerified||!user.telegramLinkCodeHash||!user.telegramLinkExpiresAt||user.telegramLinkExpiresAt.getTime()<=Date.now()||user.telegramLinkAttempts>=5)return res.status(400).json({message:"The code is invalid or expired. Request a new one."});
 if(user.telegramId&&user.telegramId!==req.telegramId)return res.status(409).json({message:"This Academia account is linked to another Telegram account."});
 if(user.telegramLinkCodeHash!==digest(code)){user.telegramLinkAttempts+=1;await user.save();return res.status(400).json({message:"The code is incorrect."});}
 user.telegramId=req.telegramId;user.profile.language=language;user.telegramLinkCodeHash=undefined;user.telegramLinkExpiresAt=undefined;user.telegramLinkAttempts=0;user.telegramLinkLastSentAt=undefined;
 await user.save();return res.json({user:publicUser(user)});
}
export async function me(req,res){return req.telegramUser?res.json({linked:true,user:publicUser(req.telegramUser)}):res.json({linked:false});}
export async function unlink(req,res){if(req.telegramUser)await User.updateOne({_id:req.telegramUser._id,telegramId:req.telegramId},{$unset:{telegramId:1}});return res.json({success:true});}
export async function courses(req,res){
 if(!req.telegramUser)return res.status(404).json({message:"Link your Academia account first."});
 const role=req.telegramUser.role==="instructor"?"teacher":req.telegramUser.role;
 if(role==="student"){const rows=await Enrollment.find({student:req.telegramUser._id}).populate("course","title description category status");return res.json({courses:rows.filter(x=>x.course&&x.course.status!=="draft").map(x=>({id:String(x.course._id),title:x.course.title,description:x.course.description,category:x.course.category,progressPercent:x.progressPercent||0,status:x.status}))});}
 const filter=role==="admin"?{}:{teacher:req.telegramUser._id};const rows=await Course.find(filter).select("title description category status").sort({updatedAt:-1}).limit(50);
 return res.json({courses:rows.map(x=>({id:String(x._id),title:x.title,description:x.description,category:x.category,status:x.status}))});
}
export async function progress(req,res){
 if(!req.telegramUser||req.telegramUser.role!=="student")return res.status(403).json({message:"Student access required."});
 const rows=await Enrollment.find({student:req.telegramUser._id}).populate("course","title status"),list=rows.filter(x=>x.course&&x.course.status!=="draft");
 return res.json({totalCourses:list.length,completedCourses:list.filter(x=>x.status==="completed"||x.progressPercent===100).length,averageProgress:list.length?Math.round(list.reduce((s,x)=>s+(x.progressPercent||0),0)/list.length):0});
}
export async function quizResults(req,res){
 if(!req.telegramUser||req.telegramUser.role!=="student")return res.status(403).json({message:"Student access required."});
 const rows=await QuizAttempt.find({student:req.telegramUser._id,status:"submitted"}).populate("quiz","title").populate("course","title").sort({submittedAt:-1}).limit(20).select("score passed quiz course");
 return res.json({results:rows.map(x=>({quiz:x.quiz?.title||"Quiz",course:x.course?.title||"Course",score:x.score,passed:x.passed}))});
}
export async function courseMaterials(req,res){
 if(!req.telegramUser)return res.status(404).json({message:"Link your Academia account first."});
 const course=await Course.findById(req.params.courseId);if(!course||course.status==="draft")return res.status(404).json({message:"Course not found."});
 const role=req.telegramUser.role==="instructor"?"teacher":req.telegramUser.role;
 if(role==="student"&&!await Enrollment.exists({student:req.telegramUser._id,course:course._id}))return res.status(403).json({message:"You are not enrolled in this course."});
 if(role==="teacher"&&String(course.teacher)!==String(req.telegramUser._id))return res.status(403).json({message:"You do not manage this course."});
 return res.json({course:{title:course.title,description:course.description},curriculum:(course.curriculum||[]).map(m=>({title:m.title,lessons:(m.lessons||[]).filter(l=>l.status==="published").map(l=>({title:l.title,description:l.description,content:l.content,learningObjectives:l.learningObjectives,takeaways:l.takeaways}))}))});
}
export async function teacherOverview(req,res){
 if(!req.telegramUser||!["teacher","instructor","admin"].includes(req.telegramUser.role))return res.status(403).json({message:"Teacher access required."});
 const filter=req.telegramUser.role==="admin"?{}:{teacher:req.telegramUser._id},list=await Course.find(filter).select("_id title status"),ids=list.map(x=>x._id);
 const [enrolledStudents,publishedCourses]=await Promise.all([Enrollment.countDocuments({course:{$in:ids}}),Course.countDocuments({...filter,status:"published"})]);
 return res.json({totalCourses:list.length,publishedCourses,enrolledStudents});
}
export async function adminOverview(req,res){
 if(!req.telegramUser||req.telegramUser.role!=="admin")return res.status(403).json({message:"Administrator access required."});
 const [users,students,teachers,totalCourses,enrollments]=await Promise.all([User.countDocuments(),User.countDocuments({role:"student"}),User.countDocuments({role:{$in:["teacher","instructor"]}}),Course.countDocuments(),Enrollment.countDocuments()]);
 return res.json({users,students,teachers,courses:totalCourses,enrollments});
}