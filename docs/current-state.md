# Current State

- Date: 2026-07-03
- Phase: 5 — implementation complete; remote smoke pending
- Status: SQLite/Docker MVP implemented and locally verified
- Stack: Node.js 22+, strict TypeScript, Vitest, ESLint, Drizzle ORM, SQLite (`better-sqlite3`)
- Next: configure secrets and run Docker build/smoke on the target VPS

## Notes

- Existing `AGENTS.md` instructions were preserved.
- OpenSpec uses the documented repository-local fallback because the CLI could
  not write its global configuration inside the sandbox.
- Channel ingestion uses a dedicated MTProto service account; Bot API handles
  user interaction and notifications.
- SQLite runs as a single process/writer with WAL, foreign keys, and a bounded
  busy timeout. Its file lives on a persistent Docker disk; horizontal replicas
  are unsupported.
- Automated off-server backups are Future work. Until then, only documented
  manual consistent snapshots are available and VPS disk loss remains a data-loss risk.
- G2 evidence: `npx openspec validate --all --strict` passed all six baseline
  specifications; `node scripts/check-traceability.mjs` reported zero failures.
- G3: the customer approved the capability plan and SQLite-in-Docker deployment.
- Local verification: 89 tests, lint, strict typecheck, build, no-AI audit,
  coverage ratchet, strict OpenSpec, and dependency audit passed.
- Docker is not installed in the development environment, so image build,
  Compose health, real Telegram login, and live channel delivery remain pending
  on the target VPS. Active OpenSpec changes remain unarchived until that smoke
  evidence and the unavailable independent reviews are completed.
