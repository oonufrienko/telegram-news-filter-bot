import { describe, expect, it } from "vitest";

import { loadConfig } from "../../src/config.js";

const validEnvironment = {
  BOT_TOKEN: "123456:valid-looking-bot-token",
  TELEGRAM_API_ID: "12345",
  TELEGRAM_API_HASH: "0123456789abcdef0123456789abcdef",
  TELEGRAM_SESSION: "opaque-session-value",
  DATABASE_PATH: "/app/data/bot.sqlite",
  HEALTH_TOKEN: "health-token-at-least-32-characters",
  ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
} as const;

describe("runtime configuration", () => {
  // @trace NFR-3, NFR-4, NFR-15, TC-1
  it("parses a complete environment into immutable typed configuration", () => {
    const config = loadConfig(validEnvironment);

    expect(config.databasePath).toBe("/app/data/bot.sqlite");
    expect(config.telegram.apiId).toBe(12345);
    expect(Object.isFrozen(config)).toBe(true);
  });

  // @trace NFR-3, NFR-5
  it("fails closed without echoing supplied secret values", () => {
    const secret = "must-never-appear-in-an-error";

    expect(() => loadConfig({ ...validEnvironment, BOT_TOKEN: secret, HEALTH_TOKEN: "" })).toThrow(
      /HEALTH_TOKEN/,
    );
    try {
      loadConfig({ ...validEnvironment, BOT_TOKEN: secret, HEALTH_TOKEN: "" });
    } catch (error) {
      expect(String(error)).not.toContain(secret);
    }
  });

  // @trace TC-3, NFR-3
  it("rejects a database path outside the persistent data directory", () => {
    expect(() => loadConfig({ ...validEnvironment, DATABASE_PATH: "/tmp/bot.sqlite" })).toThrow(
      /DATABASE_PATH/,
    );
  });

  it("allows an isolated database path only in test mode", () => {
    expect(loadConfig({ ...validEnvironment, DATABASE_PATH: "/tmp/bot.sqlite" }, { allowNonPersistentDatabasePath: true }).databasePath)
      .toBe("/tmp/bot.sqlite");
  });

  it("does not accept an environment-controlled path bypass", () => {
    expect(() => loadConfig({ ...validEnvironment, NODE_ENV: "test", DATABASE_PATH: "/tmp/bot.sqlite" })).toThrow(/DATABASE_PATH/);
  });
});
