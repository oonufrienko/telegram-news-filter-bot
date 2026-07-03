# Current State

- Date: 2026-07-03
- Phase: 1 — requirements and scope definition
- Status: G1 scope approved; baseline capability specifications in progress
- Stack: Node.js 22+, strict TypeScript, Vitest, ESLint, PostgreSQL
- Next: author and validate baseline OpenSpec capability specifications

## Notes

- Existing `AGENTS.md` instructions were preserved.
- OpenSpec uses the documented repository-local fallback because the CLI could
  not write its global configuration inside the sandbox.
- Channel ingestion uses a dedicated MTProto service account; Bot API handles
  user interaction and notifications.
