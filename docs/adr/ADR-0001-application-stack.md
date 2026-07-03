# ADR-0001: Use a TypeScript Telegram service with SQLite

- **Status:** Accepted
- **Date:** 2026-07-03
- **Deciders:** orchestrator; channel-access adapter pending scope sign-off

## Context

The product is a long-running Telegram bot that stores user subscriptions,
matches new channel posts deterministically, and sends notifications. It needs
strong Unicode support, async Telegram clients, durable deduplication, and a
testable deployment artifact. AI-based matching is explicitly prohibited.

## Decision

Use Node.js 22+ with strict TypeScript, Vitest, ESLint, Drizzle ORM, and SQLite
through `better-sqlite3`. The database file resides on a persistent Docker
disk. The application enables WAL mode, foreign-key enforcement, and a bounded
busy timeout at startup. The MVP runs exactly one application process/writer;
horizontal replicas are unsupported. The bot
interface will use grammY. If arbitrary public channels are approved, a single
dedicated MTProto client will be added; otherwise the service will use Bot API
channel updates only.

Matching will be deterministic and rule-based. No AI model or external AI API
will be included.

## Consequences

- One runtime can handle the bot UI and either channel-access adapter.
- SQLite constraints and transactions enforce delivery deduplication across
  restarts while keeping single-server deployment simple.
- The database must not live only in a container's ephemeral filesystem;
  multiple application replicas are unsupported.
- Automated off-server backup, retention, restore rehearsal, and RPO/RTO
  guarantees are deferred under NFR-18. A manual consistent snapshot is only
  an interim procedure; VPS disk loss can otherwise lose data.
- MTProto credentials and session storage are needed only for the wider access
  mode and must remain secrets.
