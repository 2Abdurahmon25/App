import { spawn } from "node:child_process";
import { get } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("../", import.meta.url)));
const webPort = Number(process.env.VITE_PORT) || 5173;
const apiPort = Number(process.env.PORT) || 5000;
const children = [];
let stopping = false;

function getLocalResponse(port, hostname) {
  return new Promise((resolveResponse, reject) => {
    const request = get(
      { hostname, port, path: "/", timeout: 1000 },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
        });
        response.on("end", () => {
          resolveResponse({ statusCode: response.statusCode, body });
        });
      },
    );

    request.on("timeout", () => {
      request.destroy(Object.assign(new Error("Local server check timed out."), {
        code: "ETIMEDOUT",
      }));
    });
    request.on("error", reject);
  });
}

async function localServerMatches(
  port,
  predicate,
  hostnames = ["127.0.0.1"],
) {
  for (const hostname of hostnames) {
    try {
      if (predicate(await getLocalResponse(port, hostname))) {
        return true;
      }
    } catch (error) {
      if (!["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT"].includes(error.code)) {
        throw error;
      }
    }
  }

  return false;
}

function stopServices(exitCode) {
  if (stopping) {
    return;
  }

  stopping = true;
  process.exitCode = exitCode;

  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGINT");
    }
  }

  const forceStopTimer = setTimeout(() => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGTERM");
      }
    }
  }, 2000);
  forceStopTimer.unref();
}

process.on("SIGINT", () => stopServices(0));
process.on("SIGTERM", () => stopServices(0));

const webAlreadyRunning = await localServerMatches(
  webPort,
  ({ statusCode, body }) =>
    statusCode === 200 && body.includes("/src/main.jsx") && body.includes("@vite/client"),
  ["localhost", "127.0.0.1", "::1"],
);
const apiAlreadyRunning = await localServerMatches(
  apiPort,
  ({ statusCode, body }) =>
    statusCode === 200 &&
    body.includes('"status":"ok"') &&
    body.includes('"service":"edu-api"'),
);

const services = [];
if (apiAlreadyRunning) {
  console.log(`[api] Already running at http://localhost:${apiPort}; skipping.`);
} else {
  services.push({
    name: "api",
    cwd: resolve(projectRoot, "backend"),
    args: ["--watch", "src/server.js"],
  });
}

if (webAlreadyRunning) {
  console.log(`[web] Already running at http://localhost:${webPort}; skipping.`);
} else {
  services.push({
    name: "web",
    cwd: projectRoot,
    args: [resolve(projectRoot, "node_modules", "vite", "bin", "vite.js")],
  });
}

async function waitForApi(child, state) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (state.failure) throw state.failure;
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error("API process exited before becoming ready.");
    }

    if (await localServerMatches(
      apiPort,
      ({ statusCode, body }) =>
        statusCode === 200 &&
        body.includes('"status":"ok"') &&
        (body.includes('"service":"academia-api"') || body.includes('"service":"edu-api"')),
    )) {
      return;
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }

  if (state.failure) throw state.failure;
  throw new Error(`API did not become ready within 20 seconds on port ${apiPort}.`);
}

try {
  for (const service of services) {
    if (stopping) throw new Error("Startup cancelled.");

    console.log(`[${service.name}] Starting...`);
    const child = spawn(process.execPath, service.args, {
      cwd: service.cwd,
      env: process.env,
      stdio: service.name === "api" ? ["inherit", "pipe", "pipe"] : "inherit",
    });
    const state = { failure: null };
    children.push(child);

    if (service.name === "api") {
      let output = "";
      const forwardApiOutput = (stream, destination) => {
        stream.on("data", (chunk) => {
          const text = chunk.toString();
          destination.write(text);
          output = `${output}${text}`.slice(-2000);
          if (!state.failure && output.includes("Server startup failed:")) {
            state.failure = new Error("API reported a startup failure.");
            stopServices(1);
          }
        });
      };
      forwardApiOutput(child.stdout, process.stdout);
      forwardApiOutput(child.stderr, process.stderr);
    }

    child.on("error", (error) => {
      state.failure = error;
      console.error(`[${service.name}] Failed to start: ${error.message}`);
      stopServices(1);
    });

    child.on("exit", (code, signal) => {
      state.failure = new Error(
        `[${service.name}] Process stopped${signal ? ` (${signal})` : ""}.`,
      );
      if (!stopping) {
        const exitCode = code === 0 && !signal ? 0 : code || 1;
        console.error(
          `[${service.name}] Stopped${signal ? ` (${signal})` : ""}; stopping the other service.`,
        );
        stopServices(exitCode || 1);
      }
    });

    if (service.name === "api") {
      try {
        await waitForApi(child, state);
      } catch (error) {
        stopServices(1);
        throw error;
      }
    }
  }
} catch (error) {
  console.error(`[dev] ${error.message}`);
  stopServices(1);
}
