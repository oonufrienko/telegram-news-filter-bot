import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import Database from "better-sqlite3";

const migrationDirectory = resolve("drizzle");

export function applyMigration(database: Database.Database, hash: string, sql: string): void {
  database.transaction(() => {
    database.exec(sql);
    database.prepare("INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)").run(hash, Date.now());
  })();
}

export function rollbackMigration(database: Database.Database, hash: string, sql: string): void {
  database.transaction(() => {
    database.exec(sql);
    database.prepare("DELETE FROM __drizzle_migrations WHERE hash = ?").run(hash);
  })();
}

/** @internal Raw SQLite access is restricted to persistence infrastructure, bootstrap, and persistence tests. */
export function openDatabase(path: string): Database.Database {
  mkdirSync(dirname(path), { recursive: true });
  const database = new Database(path);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.pragma("busy_timeout = 5000");
  if (database.pragma("journal_mode", { simple: true }) !== "wal" ||
      database.pragma("foreign_keys", { simple: true }) !== 1) {
    database.close();
    throw new Error("SQLite safety PRAGMAs could not be enabled");
  }
  const busyTimeout = database.pragma("busy_timeout", { simple: true });
  if (typeof busyTimeout !== "number" || busyTimeout <= 0 || busyTimeout > 10_000) {
    database.close();
    throw new Error("SQLite busy_timeout is outside the safe bound");
  }
  database.exec("CREATE TABLE IF NOT EXISTS __drizzle_migrations (id INTEGER PRIMARY KEY, hash TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)");
  if (!database.prepare("SELECT 1 FROM __drizzle_migrations WHERE hash = ?").get("0000_initial")) {
    applyMigration(database, "0000_initial", readFileSync(resolve(migrationDirectory, "0000_initial.sql"), "utf8"));
  }
  return database;
}
