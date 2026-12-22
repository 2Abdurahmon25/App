import { timingSafeEqual } from "node:crypto";
import User from "../models/User.js";
export default async function telegramBotAuth(req,res,next){
 const expected=process.env.TELEGRAM_BOT_API_SECRET||"", supplied=req.get("x-telegram-bot-secret")||"";
 if(Buffer.byteLength(expected)<32||Buffer.byteLength(expected)!==Buffer.byteLength(supplied)||!timingSafeEqual(Buffer.from(expected),Buffer.from(supplied))) return res.status(401).json({message:"Unauthorized bot request."});
 const telegramId=req.get("x-telegram-user-id");
 if(!telegramId||!/^\d{1,24}$/.test(telegramId)) return res.status(401).json({message:"Telegram identity is required."});
 try{req.telegramId=telegramId;req.telegramUser=await User.findOne({telegramId}).select("name email role profile.language emailVerified");next();}catch(error){next(error);}
}