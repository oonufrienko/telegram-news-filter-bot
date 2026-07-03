import { describe, expect, it } from "vitest";
import { safeLog } from "../../src/operations/logger.js";

describe("privacy-safe logging", () => {
  it("allows only enum fields and omits protected fields including short values", () => {
    let output = "";
    safeLog({ level: "error", component: "application", event: "operation_failed", errorCode: "INTERNAL_ERROR", token: "tiny", searchTerm: "war", messageBody: "private post" } as never,
      (line) => { output = line; });
    expect(output).toContain("INTERNAL_ERROR");
    expect(output).not.toMatch(/tiny|war|private post|messageBody|token|searchTerm/);
  });

  it("omits arbitrary high-entropy strings passed by an untyped caller", () => {
    let output = "";
    safeLog({ level: "error", component: "application", event: "abcdefghijklmnopqrstuvwxyz0123456789" } as never,
      (line) => { output = line; });
    expect(output).not.toContain("abcdefghijklmnopqrstuvwxyz0123456789");
  });
});
