import { setServers } from "node:dns";
import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";

dotenv.config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), "../../backend.env"),
});

if (process.env.MONGO_DNS_SERVER) {
  setServers([process.env.MONGO_DNS_SERVER]);
}

const app = express();
const port = Number(process.env.PORT) || 5000;
const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

app.use(cors({ origin: frontendOrigin }));
app.use(express.json({ limit: "10kb" }));
app.use("/api/auth", authRoutes);

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "edu-api" });
});

app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body must contain valid JSON." });
  }

  if (error?.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large." });
  }

  console.error("Unhandled request error:", error);
  return res.status(500).json({ message: "Internal server error." });
});

async function startServer() {
  await connectDB();

  app.listen(port, () => {
    console.log(`API server listening on port ${port}.`);
  });
}

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;
});
