import { describe, expect, it } from "vitest";

import { getHealthSnapshot } from "../../src/operations/health.js";

describe("protected health", () => {
  // @trace NFR-5, NFR-17
  it("returns only aggregate pipeline state to an authorized monitor", () => {
    const snapshot = getHealthSnapshot(
      { ingestion: "healthy", delivery: "healthy" },
      "configured-monitor-token-value-123",
      "configured-monitor-token-value-123",
    );

    expect(snapshot).toEqual({ overall: "healthy", ingestion: "healthy", delivery: "healthy" });
    expect(JSON.stringify(snapshot)).not.toMatch(/token|session|message|term|database|identifier/i);
  });

  // @trace NFR-17
  it("reports overall unhealthy when either pipeline is unhealthy", () => {
    expect(
      getHealthSnapshot(
        { ingestion: "healthy", delivery: "unhealthy" },
        "configured-monitor-token-value-123",
        "configured-monitor-token-value-123",
      ),
    ).toEqual({ overall: "unhealthy", ingestion: "healthy", delivery: "unhealthy" });
  });

  // @trace NFR-3, NFR-5, NFR-17
  it("returns no health details without valid authorization", () => {
    expect(
      getHealthSnapshot(
        { ingestion: "healthy", delivery: "healthy" },
        "wrong-token",
        "configured-monitor-token-value-123",
      ),
    ).toBeNull();
  });
});

