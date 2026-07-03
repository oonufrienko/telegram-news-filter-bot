export const applicationName = "telegram-news-filter-bot";

import { loadConfig } from "./config.js";
import { safeLog } from "./operations/logger.js";
import { FileHealthState } from "./operations/health-state.js";
import { openDatabase } from "./persistence/database.js";
import { ApplicationRuntime } from "./runtime.js";
import { dirname, join } from "node:path";

export async function start(environment: Record<string, string | undefined> = process.env): Promise<() => Promise<void>> {
  const config = loadConfig(environment);
  const database = openDatabase(config.databasePath);
  const health = new FileHealthState(join(dirname(config.databasePath), "health.json"));
  health.write({ ingestion: "unhealthy", delivery: "unhealthy" });
  const runtime = new ApplicationRuntime(config.botToken, config.telegram, database);
  await runtime.start();
  health.write({ ingestion: "healthy", delivery: "healthy" });
  safeLog({ level: "info", component: "application", event: "started", status: "unhealthy" });
  let closed = false;
  return async () => {
    if (closed) return;
    closed = true;
    health.write({ ingestion: "unhealthy", delivery: "unhealthy" });
    await runtime.stop();
    database.close();
    safeLog({ level: "info", component: "application", event: "stopped", status: "healthy" });
  };
}

if (process.argv[1]?.endsWith("index.js")) {
  const shutdown = await start();
  process.once("SIGINT", () => { void shutdown(); });
  process.once("SIGTERM", () => { void shutdown(); });
}
