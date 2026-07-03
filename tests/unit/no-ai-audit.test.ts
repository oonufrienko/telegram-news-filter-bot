import { describe, expect, it } from "vitest";

import { auditNoAiRuntime } from "../../src/operations/no-ai-audit.js";

describe("no-AI runtime audit", () => {
  // @trace FR-18, NFR-16, TC-4
  it("passes deterministic runtime surfaces and records what was inspected", () => {
    const result = auditNoAiRuntime({
      productionDependencies: ["grammy", "telegram", "drizzle-orm", "better-sqlite3"],
      configuration: { TELEGRAM_API_URL: "https://api.telegram.org" },
      allowedEndpoints: ["https://api.telegram.org", "https://149.154.167.50"],
      runtimeImports: ["src/ingestion/telegram.ts", "src/matching/deterministic.ts"],
    });

    expect(result).toMatchObject({ passed: true });
    expect(result.inspected).toEqual([
      "productionDependencies",
      "configuration",
      "allowedEndpoints",
      "runtimeImports",
    ]);
  });

  // @trace FR-18, NFR-16, TC-4
  it.each([
    ["dependency", { productionDependencies: ["openai"] }],
    ["configuration key", { configuration: { OPENAI_API_KEY: "secret-not-for-output" } }],
    ["endpoint", { allowedEndpoints: ["https://api.openai.com/v1/embeddings"] }],
    ["runtime import", { runtimeImports: ["src/matching/vector-client.ts"] }],
    ["known SDK", { productionDependencies: ["@anthropic-ai/sdk"] }],
    ["Mistral SDK", { productionDependencies: ["mistralai"] }],
    ["model artifact", { allowedEndpoints: ["dist/models/weights.safetensors"] }],
    ["artifact URL", { allowedEndpoints: ["https://cdn.example.test/assets/arbitrary-name.onnx?version=2"] }],
    ["source signature", { runtimeImports: ["const client = new OpenAI({ apiKey });"] }],
  ])("rejects a prohibited %s without exposing secret values", (_surface, override) => {
    const result = auditNoAiRuntime({
      productionDependencies: [],
      configuration: {},
      allowedEndpoints: [],
      runtimeImports: [],
      ...override,
    });

    expect(result.passed).toBe(false);
    expect(result.findings.length).toBeGreaterThan(0);
    expect(JSON.stringify(result)).not.toContain("secret-not-for-output");
  });
});
