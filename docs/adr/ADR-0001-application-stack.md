# ADR-0001: Use a TypeScript Telegram service with PostgreSQL

- **Status:** Accepted
- **Date:** 2026-07-03
- **Deciders:** orchestrator; channel-access adapter pending scope sign-off

## Context

The product is a long-running Telegram bot that stores user subscriptions,
matches new channel posts deterministically, and sends notifications. It needs
strong Unicode support, async Telegram clients, durable deduplication, and a
testable deployment artifact. AI-based matching is explicitly prohibited.

## Decision

Use Node.js 22+ with strict TypeScript, Vitest, ESLint, and PostgreSQL. The bot
interface will use grammY. If arbitrary public channels are approved, a single
dedicated MTProto client will be added; otherwise the service will use Bot API
channel updates only. The exact persistence library is deferred until the
requirements checkpoint to avoid speculative dependencies.

Matching will be deterministic and rule-based. No AI model or external AI API
will be included.

## Consequences

- One runtime can handle the bot UI and either channel-access adapter.
- PostgreSQL can enforce delivery deduplication across restarts.
- MTProto credentials and session storage are needed only for the wider access
  mode and must remain secrets.
