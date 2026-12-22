import express from "express";
import Certificate from "../models/Certificate.js";

const router = express.Router();

router.get("/verify/:code", async (req, res, next) => {
  try {
    const code = String(req.params.code || "").trim().toUpperCase();
    if (!code) {
      return res.status(404).json({ valid: false });
    }

    const cert = await Certificate.findOne({ code })
      .populate("student", "name")
      .populate("course", "title")
      .lean();

    if (!cert || !cert.student || !cert.course) {
      return res.status(404).json({ valid: false });
    }

    return res.json({
      valid: true,
      studentName: cert.student.name,
      courseTitle: cert.course.title,
      issuedAt: cert.issuedAt,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
