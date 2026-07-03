import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { openDatabase } from "../../src/persistence/database.js";

const temporaryDirectories: string[] = [];

function databasePath(): string {
  const directory = mkdtempSync(join(tmpdir(), "news-filter-sqlite-"));
  temporaryDirectories.push(directory);
  return join(directory, "bot.sqlite");
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { force: true, recursive: true });
  }
});

describe("SQLite foundation", () => {
  // @trace TC-1, TC-3, NFR-15
  it("applies migrations and required PRAGMAs to a real SQLite file", () => {
    const database = openDatabase(databasePath());

    expect(database.pragma("journal_mode", { simple: true })).toBe("wal");
    expect(database.pragma("foreign_keys", { simple: true })).toBe(1);
    expect(database.pragma("busy_timeout", { simple: true })).toBeGreaterThan(0);
    expect(database.pragma("busy_timeout", { simple: true })).toBeLessThanOrEqual(10_000);

    const tables = database
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => (row as { name: string }).name);
    expect(tables).toEqual(
      expect.arrayContaining([
        "users",
        "pending_setups",
        "channels",
        "subscriptions",
        "terms",
        "activation_watermarks",
        "deliveries",
        "delivery_retries",
        "deletion_journal",
      ]),
    );
    const subscriptionColumns = database.pragma("table_info(subscriptions)") as Array<{ name: string }>;
    expect(subscriptionColumns.map(({ name }) => name)).toContain("status");
    database.close();
  });

  // @trace TC-3, NFR-15
  it("enforces foreign keys", () => {
    const database = openDatabase(databasePath());

    expect(() =>
      database
        .prepare("INSERT INTO subscriptions (id, user_id, channel_id, created_at) VALUES (?, ?, ?, ?)")
        .run("sub-1", "missing-user", "missing-channel", 1),
    ).toThrow(/foreign key/i);
    database.close();
  });

  // @trace TC-3, NFR-15
  it("preserves committed data and migrations across close and reopen", () => {
    const path = databasePath();
    const first = openDatabase(path);
    first.prepare("INSERT INTO users (id, telegram_user_id, locale, created_at) VALUES (?, ?, ?, ?)").run(
      "user-1",
      "10001",
      "uk",
      1,
    );
    first.close();

    const reopened = openDatabase(path);
    expect(reopened.prepare("SELECT locale FROM users WHERE id = ?").get("user-1")).toEqual({ locale: "uk" });
    expect(reopened.prepare("SELECT COUNT(*) AS count FROM __drizzle_migrations").get()).toEqual({ count: 1 });
    reopened.close();
  });
});
