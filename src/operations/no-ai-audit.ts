export interface AuditSurfaces {
  productionDependencies: string[];
  configuration: Record<string, string>;
  allowedEndpoints: string[];
  runtimeImports: string[];
}

const aiDependencies = new Set([
  "openai", "@anthropic-ai/sdk", "langchain", "@langchain/core", "@google/generative-ai",
  "cohere-ai", "llamaindex", "@huggingface/transformers", "@tensorflow/tfjs", "onnxruntime-node",
  "mistralai",
]);
const prohibitedSurface = /(?:^|[-_/.])(openai|anthropic|langchain|embeddings?|vector[-_]?client|semantic[-_]?classifier|tensorflow|transformers?|ollama|ai[-_]?sdk)(?:$|[-_/.])/i;
const artifact = /\.(?:onnx|pt|pth|bin|safetensors)(?:$|[?#])/i;
const contentSignature = /new\s+OpenAI\b|embeddings?\.(?:create|embed)\s*\(|\/v1\/(?:embeddings|chat\/completions)|vector(?:Store|Database)\b|generateContent\s*\(/i;

export function auditNoAiRuntime(surfaces: AuditSurfaces) {
  const findings: Array<{ surface: keyof AuditSurfaces; location: string }> = [];
  const inspect = (surface: keyof AuditSurfaces, values: string[]) => {
    values.forEach((value, index) => {
      const dependencyViolation = surface === "productionDependencies" &&
        (aiDependencies.has(value.toLowerCase()) || [...aiDependencies].some((name) => value.toLowerCase().startsWith(`${name}/`)));
      if (dependencyViolation || prohibitedSurface.test(value) || artifact.test(value) || contentSignature.test(value)) {
        findings.push({ surface, location: String(index) });
      }
    });
  };
  inspect("productionDependencies", surfaces.productionDependencies);
  inspect("configuration", Object.keys(surfaces.configuration));
  inspect("configuration", Object.values(surfaces.configuration));
  inspect("allowedEndpoints", surfaces.allowedEndpoints);
  inspect("runtimeImports", surfaces.runtimeImports);
  return {
    passed: findings.length === 0,
    inspected: ["productionDependencies", "configuration", "allowedEndpoints", "runtimeImports"],
    findings,
  };
}
