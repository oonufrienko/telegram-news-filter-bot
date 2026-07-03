# Tasks

## 1. Change definition and red tests

- [x] 1.1 Validate this OpenSpec change with `openspec validate add-foundations-and-operations --strict`.
- [x] 1.2 Add red unit tests for validated environment configuration and secret-safe failures.
- [x] 1.3 Add red real-SQLite integration/smoke tests for migrations, PRAGMAs, foreign keys, and reopen durability.
- [x] 1.4 Add red tests for protected health output, privacy-safe logging, and the no-AI runtime audit.

## 2. Runtime dependencies and contracts

- [x] 2.1 Add pinned runtime dependencies for Drizzle, `better-sqlite3`, grammY, GramJS, and configuration validation, plus required type packages.
- [x] 2.2 Define strict configuration, clock, adapter, transaction, and repository contracts without implementing later capability behavior.
- [x] 2.3 Add privacy-safe structured logging with field allowlisting and secret redaction.

## 3. SQLite schema and migrations

- [x] 3.1 Define the initial schema for users, pending setup, channels, subscriptions, terms, activation watermarks, deliveries, retry state, and deletion reconciliation.
- [x] 3.2 Add versioned Drizzle migrations with forward and rollback verification against a real SQLite file.
- [x] 3.3 Initialize and verify WAL mode, foreign keys, and a bounded busy timeout.
- [x] 3.4 Implement transaction and repository boundaries that prevent unscoped cross-user access.

## 4. Operations and deployment

- [x] 4.1 Implement protected health state for overall, ingestion, and delivery without exposing protected data.
- [x] 4.2 Add graceful startup/shutdown and single-process enforcement.
- [x] 4.3 Add a multi-stage Dockerfile with an unprivileged runtime user and healthcheck.
- [x] 4.4 Add Docker Compose with exactly one application replica, `restart: unless-stopped`, server-only `.env`, and `./data:/app/data` persistence.
- [x] 4.5 Document VPS deployment, updates, diagnostics, and the manual consistent-snapshot procedure with the Future NFR-18 warning.
- [x] 4.6 Implement the deterministic no-AI dependency/configuration/endpoint/import audit.

## 5. Green and validation

- [x] 5.1 Make the slice tests green without adding later-slice behavior.
- [ ] 5.2 Run lint, strict typecheck, unit/integration tests, production build, container smoke, traceability, and no-AI audit.
- [ ] 5.3 Record local evidence separately from deploy-gated NFR-4, NFR-9, and NFR-17 evidence.
- [ ] 5.4 Complete independent specification, code, and security review; resolve all critical/high findings.
- [ ] 5.5 Mark tasks complete and archive the validated change only after every gate passes.
