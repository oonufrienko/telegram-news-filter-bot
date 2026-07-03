import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

import { auditNoAiRuntime } from "../dist/operations/no-ai-audit.js";

const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const dependencies = Object.keys(manifest.dependencies ?? {});
const files = [];
for (const root of ["src", "dist"]) {
  const visit = (directory) => {
    for (const entry of readdirSync(directory)) {
      const path = resolve(directory, entry);
      if (statSync(path).isDirectory()) visit(path);
      else if (/\.(?:ts|js|json|bin|onnx|pt|safetensors)$/.test(path)) files.push(path);
    }
  };
  visit(resolve(root));
}
const sourceText = files.map((path) => `${path}\n${readFileSync(path, "utf8")}`);
const auditedRuntimeText = files
  .filter((path) => !/operations[/\\]no-ai-audit\.(?:ts|js)$/.test(path))
  .map((path) => `${path}\n${readFileSync(path, "utf8")}`);
const configurationKeys = [...new Set(sourceText.flatMap((text) => [...text.matchAll(/\b[A-Z][A-Z0-9_]{3,}\b/g)].map((match) => match[0])))];
const endpoints = sourceText.flatMap((text) => [...text.matchAll(/https?:\/\/[^\s"']+/g)].map((match) => match[0]));
const artifacts = files.filter((path) => /\.(?:onnx|pt|safetensors|bin)$/.test(path));
const imports = sourceText.flatMap((text) => [
  ...[...text.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]),
  ...[...text.matchAll(/import\s*\(["']([^"']+)["']/g)].map((match) => match[1]),
]);
const result = auditNoAiRuntime({
  productionDependencies: dependencies,
  configuration: Object.fromEntries(configurationKeys.map((key) => [key, key])),
  allowedEndpoints: [...endpoints, ...artifacts],
  runtimeImports: [...imports, ...auditedRuntimeText],
});
if (!result.passed) {
  console.error(`No-AI audit failed: ${JSON.stringify(result.findings)}`);
  process.exit(1);
}
console.log(`No-AI audit passed; inspected dependencies=${dependencies.length}, files=${files.length}, configKeys=${configurationKeys.length}, endpoints/artifacts=${endpoints.length + artifacts.length}`);
