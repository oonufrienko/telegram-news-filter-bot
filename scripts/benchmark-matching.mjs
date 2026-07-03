import { cpus, platform, release } from "node:os";
import { performance } from "node:perf_hooks";

import { evaluateSubscriptions, prepareTerms } from "../dist/matching/index.js";

const count = 10_000;
const warmup = 5;
const iterations = 30;
const representativeTerms = [
  prepareTerms("обстріл"),
  prepareTerms("черговий обстріл"),
  prepareTerms("війна, attacks, 2026, 東京"),
  prepareTerms("планується, планує, атаки, атакуют, этажи, attacked, is"),
];
const subscriptions = Array.from({ length: count }, (_, index) => ({
  id: `subscription-${index}`,
  userId: `user-${index}`,
  channelId: "reference-channel",
  terms: representativeTerms[index % representativeTerms.length],
}));
const post = "Росія планує черговий обстріл у 2026 році; attacks, этажи, 東京.";
const run = () => {
  const started = performance.now();
  evaluateSubscriptions("reference-channel", post, subscriptions);
  return performance.now() - started;
};
for (let index = 0; index < warmup; index += 1) run();
const samples = Array.from({ length: iterations }, run).sort((left, right) => left - right);
const p95 = samples[Math.ceil(samples.length * 0.95) - 1];
console.log(JSON.stringify({
  node: process.version,
  hardware: cpus()[0]?.model ?? "unknown",
  logicalCpuCount: cpus().length,
  os: `${platform()} ${release()}`,
  dataset: {
    subscriptions: count,
    distribution: "equal deterministic rotation: one-token, contiguous phrase, mixed-language, suffix-v1 corpus terms",
    distinctItemCounts: representativeTerms.map((terms) => terms.length),
    postTokens: 10,
  },
  timingBoundary: "evaluateSubscriptions call for one post and 10,000 preselected subscriptions",
  warmup,
  iterations,
  p95Milliseconds: p95,
  passed: typeof p95 === "number" && p95 < 1000,
}, null, 2));
if (typeof p95 !== "number" || p95 >= 1000) process.exitCode = 1;
