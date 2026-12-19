import { setServers } from "node:dns";
import { existsSync } from "node:fs";
import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const configDir = dirname(fileURLToPath(import.meta.url));
const standardEnvPath = resolve(configDir, "../../.env");
const legacyEnvPath = resolve(configDir, "../../../backend.env");

dotenv.config({
  path: existsSync(standardEnvPath) ? standardEnvPath : legacyEnvPath,
});

if (process.env.MONGO_DNS_SERVER) {
  setServers([process.env.MONGO_DNS_SERVER]);
}
