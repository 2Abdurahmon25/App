import "./config/env.js";
import app from "./app.js";
import connectDB from "./config/db.js";
import { assertAuthConfiguration } from "./config/auth.js";

const port = Number(process.env.PORT) || 5000;

async function startServer() {
  assertAuthConfiguration();
  await connectDB();

  app.listen(port, "127.0.0.1", () => {
    console.log(`API server listening on port ${port}.`);
  });
}

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;
});
