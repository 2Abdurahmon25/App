import { setServers } from "node:dns";
import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../backend.env"),
});

if (process.env.MONGO_DNS_SERVER) {
  setServers([process.env.MONGO_DNS_SERVER]);
}
