
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Locate backend.env relative to this file, not the terminal's working directory.
const envPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../backend.env"
);

dotenv.config({ path: envPath });

const emailUser = process.env.EMAIL_USER?.trim();
const emailPass = process.env.EMAIL_PASS?.replace(/\s+/g, "");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: emailUser,
    pass: emailPass,
  },
});

export default transporter;
