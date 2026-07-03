import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FileHealthState } from "../../src/operations/health-state.js";

describe("runtime health state", () => {
  it("persists the actual pipeline state for an independent health probe", () => {
    const directory = mkdtempSync(join(tmpdir(), "health-state-"));
    try {
      const first = new FileHealthState(join(directory, "health.json"));
      first.write({ ingestion: "healthy", delivery: "unhealthy" });
      expect(new FileHealthState(join(directory, "health.json")).read()).toEqual({ ingestion: "healthy", delivery: "unhealthy" });
    } finally { rmSync(directory, { recursive: true }); }
  });
});
