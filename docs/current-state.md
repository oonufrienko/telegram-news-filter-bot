# Current State

- Date: 2026-07-03
- Phase: 3 — capability planning
- Status: G2 baseline specifications passed; capability-plan sign-off pending
- Stack: Node.js 22+, strict TypeScript, Vitest, ESLint, PostgreSQL
- Next: obtain customer sign-off on `docs/mvp-capability-plan.md` (checkpoint 2 / G3)

## Notes

- Existing `AGENTS.md` instructions were preserved.
- OpenSpec uses the documented repository-local fallback because the CLI could
  not write its global configuration inside the sandbox.
- Channel ingestion uses a dedicated MTProto service account; Bot API handles
  user interaction and notifications.
- G2 evidence: `npx openspec validate --all --strict` passed all six baseline
  specifications; `node scripts/check-traceability.mjs` reported zero failures.
