# Deterministic matching reference benchmark

- Date: 2026-07-03
- Runtime: Node.js v26.0.0
- Hardware: Apple M1 Pro, 10 logical CPUs
- OS: Darwin 25.5.0
- Dataset: one ten-token mixed-language post and 10,000 preselected subscriptions in an equal deterministic rotation of one-token, contiguous-phrase, mixed-language, and suffix-v1 corpus term sets (1, 1, 4, and 6 distinct items)
- Timing boundary: one complete `evaluateSubscriptions` call
- Warm-up: 5 iterations
- Measured iterations: 30
- p95: 59.3246 ms
- Requirement: p95 below 1,000 ms
- Result: PASS

Reproduce with `npm run benchmark:matching`. Results vary by host; the command prints the complete environment and procedure with each run.
