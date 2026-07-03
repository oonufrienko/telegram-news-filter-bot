import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyMigration, openDatabase, rollbackMigration } from "../../src/persistence/database.js";
import { SubscriptionRepository } from "../../src/persistence/subscription-repository.js";

describe("SQLite boundaries", () => {
  it("never reads or deletes a subscription without its owning user", () => {
    const directory = mkdtempSync(join(tmpdir(), "owner-scope-"));
    const database = openDatabase(join(directory, "bot.sqlite"));
    try {
      database.exec("INSERT INTO users VALUES ('u1','1','en',1),('u2','2','en',1); INSERT INTO channels VALUES ('c1','-1','channel',1); INSERT INTO subscriptions (id,user_id,channel_id,created_at) VALUES ('s1','u1','c1',1)");
      const repository = new SubscriptionRepository(database);
      expect(repository.findForUser("u2", "s1")).toBeUndefined();
      expect(repository.deleteForUser("u2", "s1")).toBe(false);
      expect(repository.findForUser("u1", "s1")).toMatchObject({ id: "s1", userId: "u1" });
    } finally { database.close(); rmSync(directory, { recursive: true }); }
  });

  it("rolls back a failed aggregate transaction", () => {
    const directory = mkdtempSync(join(tmpdir(), "rollback-"));
    const database = openDatabase(join(directory, "bot.sqlite"));
    try {
      expect(() => database.transaction(() => {
        database.prepare("INSERT INTO users VALUES (?,?,?,?)").run("u1", "1", "en", 1);
        database.prepare("INSERT INTO subscriptions (id,user_id,channel_id,created_at) VALUES (?,?,?,?)").run("s1", "u1", "missing", 1);
      })()).toThrow(/foreign key/i);
      expect(database.prepare("SELECT count(*) count FROM users").get()).toEqual({ count: 0 });
    } finally { database.close(); rmSync(directory, { recursive: true }); }
  });

  it("rolls back every statement when a versioned migration fails", () => {
    const directory = mkdtempSync(join(tmpdir(), "migration-rollback-"));
    const database = openDatabase(join(directory, "bot.sqlite"));
    try {
      expect(() => applyMigration(database, "broken", "CREATE TABLE transient_table (id TEXT); INVALID SQL"))
        .toThrow();
      expect(database.prepare("SELECT name FROM sqlite_master WHERE name='transient_table'").get()).toBeUndefined();
      expect(database.prepare("SELECT 1 FROM __drizzle_migrations WHERE hash='broken'").get()).toBeUndefined();
    } finally { database.close(); rmSync(directory, { recursive: true }); }
  });

  it("verifies the versioned down migration against a real database", () => {
    const directory = mkdtempSync(join(tmpdir(), "migration-down-"));
    const database = openDatabase(join(directory, "bot.sqlite"));
    try {
      const down = readFileSync(join(process.cwd(), "drizzle/0000_initial.down.sql"), "utf8");
      rollbackMigration(database, "0000_initial", down);
      expect(database.prepare("SELECT name FROM sqlite_master WHERE name='users'").get()).toBeUndefined();
      expect(database.prepare("SELECT 1 FROM __drizzle_migrations WHERE hash='0000_initial'").get()).toBeUndefined();
    } finally { database.close(); rmSync(directory, { recursive: true }); }
  });
});
