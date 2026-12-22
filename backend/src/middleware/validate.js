import mongoose from "mongoose";
import { z } from "zod";

export const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: "Identifikator noto‘g‘ri.",
  });

export const httpUrlSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "URL faqat http:// yoki https:// bo‘lishi kerak.");

/**
 * Reusable Zod request validation middleware for params, query, and body.
 */
export function validateObjectIdParams(...keys) {
  const shape = Object.fromEntries(keys.map((key) => [key, objectIdSchema]));
  return validateRequest({ params: z.object(shape).passthrough() });
}

export function validateRequest({ params, query, body } = {}) {
  return (req, res, next) => {
    try {
      if (params) {
        const parsed = params.safeParse(req.params);
        if (!parsed.success) {
          return res.status(400).json({
            message: parsed.error.issues[0]?.message || "Yo‘l parametri noto‘g‘ri.",
          });
        }
        req.params = parsed.data;
      }

      if (query) {
        const parsed = query.safeParse(req.query);
        if (!parsed.success) {
          return res.status(400).json({
            message: parsed.error.issues[0]?.message || "So‘rov parametrlari noto‘g‘ri.",
          });
        }
        req.validatedQuery = parsed.data;
      }

      if (body) {
        const parsed = body.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            message: parsed.error.issues[0]?.message || "So‘rov ma’lumotlari noto‘g‘ri.",
          });
        }
        req.body = parsed.data;
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}
