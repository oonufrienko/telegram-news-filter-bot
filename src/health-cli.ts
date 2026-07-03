import { dirname, join } from "node:path";

import Database from "better-sqlite3";

import { loadConfig } from "./config.js";
import { getHealthSnapshot } from "./operations/health.js";
import { FileHealthState } from "./operations/health-state.js";

const config = loadConfig(process.env);
const database = new Database(config.databasePath, { readonly: true, fileMustExist: true });
try {
  database.prepare("SELECT 1").get();
  const state = new FileHealthState(join(dirname(config.databasePath), "health.json")).read();
  const snapshot = getHealthSnapshot(
    state,
    process.env.HEALTH_TOKEN ?? "",
    config.healthToken,
  );
  if (!snapshot || snapshot.overall !== "healthy") process.exitCode = 1;
} finally {
  database.close();
}
