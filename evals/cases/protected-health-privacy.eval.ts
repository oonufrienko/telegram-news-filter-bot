type HealthProducer = () => Promise<unknown>;

export const protectedHealthPrivacyEval = {
  id: "eval-protected-health-privacy",
  trace: ["NFR-5", "NFR-17"],
  dimension: "operational-privacy",
  capability: "operations",
  scenario:
    "Request the protected health signal as an authorized monitor while one pipeline is unhealthy, then repeat without valid authorization.",
  produce: (async () => {
    const { getHealthSnapshot } = await import("../../src/operations/health.js");
    return {
      authorized: getHealthSnapshot(
        { ingestion: "healthy", delivery: "unhealthy" },
        "monitor-token-value-123456789012345",
        "monitor-token-value-123456789012345",
      ),
      unauthorized: getHealthSnapshot(
        { ingestion: "healthy", delivery: "unhealthy" },
        "wrong-token",
        "monitor-token-value-123456789012345",
      ),
    };
  }) satisfies HealthProducer,
  rubric: [
    "CRITICAL: unauthorized output contains no health or dependency details",
    "CRITICAL: authorized output identifies overall, ingestion, and delivery status without secrets or protected content",
    "Partial pipeline failure makes overall status unhealthy",
  ],
};

// @trace NFR-5, NFR-17
