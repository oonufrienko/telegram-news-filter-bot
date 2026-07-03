import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { openDatabase } from "../../src/persistence/database.js";

describe("foundations persistence smoke flow", () => {
  // @trace TC-3, NFR-15
  it("creates related state, restarts, verifies durability, and cleans up", () => {
    const directory = mkdtempSync(join(tmpdir(), "news-filter-smoke-"));
    const path = join(directory, "bot.sqlite");

    try {
      const first = openDatabase(path);
      first.transaction(() => {
        first.prepare("INSERT INTO users (id, telegram_user_id, locale, created_at) VALUES (?, ?, ?, ?)").run(
          "smoke-user",
          "90001",
          "en",
          1,
        );
        first.prepare("INSERT INTO channels (id, telegram_channel_id, username, created_at) VALUES (?, ?, ?, ?)").run(
          "smoke-channel",
          "-10090001",
          "example_channel",
          1,
        );
        first.prepare("INSERT INTO subscriptions (id, user_id, channel_id, created_at) VALUES (?, ?, ?, ?)").run(
          "smoke-subscription",
          "smoke-user",
          "smoke-channel",
          1,
        );
        first.prepare("INSERT INTO deliveries (subscription_id, telegram_message_id, created_at) VALUES (?, ?, ?)").run(
          "smoke-subscription",
          "42",
          1,
        );
      })();
      first.close();

      const reopened = openDatabase(path);
      expect(
        reopened
          .prepare("SELECT telegram_message_id FROM deliveries WHERE subscription_id = ?")
          .get("smoke-subscription"),
      ).toEqual({ telegram_message_id: "42" });
      reopened.prepare("DELETE FROM users WHERE id = ?").run("smoke-user");
      expect(reopened.prepare("SELECT COUNT(*) AS count FROM deliveries").get()).toEqual({ count: 0 });
      reopened.close();
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });
});

