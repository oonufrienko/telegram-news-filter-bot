# Tasks

## 1. Test-first contract

- [ ] 1.1 Validate the OpenSpec change strictly.
- [ ] 1.2 Add red unit tests for watermarks, text/caption, albums, exact links, truncation, access state, and retry classification.
- [ ] 1.3 Add red real-SQLite integration tests for duplicate claims, restart durability, sending leases, and deletion fencing.
- [ ] 1.4 Add an eval for exact-link notification quality and protected-content handling.

## 2. Ingestion and rendering

- [ ] 2.1 Implement dedicated MTProto adapter lifecycle and persisted reconnect/update state.
- [ ] 2.2 Implement strict activation/observation watermark eligibility and ignore edits/history/unsupported content.
- [ ] 2.3 Implement album canonicalization and channel-isolated matcher invocation for text/caption only.
- [ ] 2.4 Implement current username resolution, deterministic access-state transitions, exact links, escaping, and Unicode-safe truncation.

## 3. Durable delivery

- [ ] 3.1 Extend migrations for workflow state, encrypted minimal pending payload, leases, outcomes, diagnostics, and observation state.
- [ ] 3.2 Implement atomic per-subscription/source-post claims and restart-safe lifetime deduplication.
- [ ] 3.3 Implement sending leases and the deletion-intent fence with finite ambiguous terminalization.
- [ ] 3.4 Implement bounded explicit retry, retry_after, permanent/ambiguous terminal outcomes, and payload cleanup.

## 4. Green and gates

- [ ] 4.1 Make tests green without changing matcher or lifecycle-command behavior.
- [ ] 4.2 Pass lint, strict typecheck, unit/integration tests, build, traceability, no-AI audit, and deploy-gated evidence classification.
- [ ] 4.3 Complete independent spec, code, and security review; resolve all critical/high findings.
- [ ] 4.4 Mark tasks complete and archive only after every gate passes.

