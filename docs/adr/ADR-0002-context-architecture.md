# ADR-0002: Keep cross-cutting rules static and product context on demand

- **Status:** Accepted
- **Date:** 2026-07-03
- **Deciders:** orchestrator and user

## Context

The project is governed by several coding tools, while product requirements and
Telegram-specific implementation details will evolve during delivery. Loading
all domain material on every turn would increase context cost and stale-context
risk.

## Decision

We will keep only durable cross-cutting rules in `AGENTS.md` and load product
requirements, OpenSpec capabilities, QA evidence, and domain code on demand.
The static context budget is 4,000 tokens.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Lean static rules plus dynamic domain context | Lower recurring cost; current task context | Requires agents to follow documented pointers |
| Put all project knowledge in `AGENTS.md` | One discovery location | High recurring cost; quickly becomes stale |

## Consequences

- Cross-tool operating rules remain easy to discover.
- Agents must load the relevant spec and source files for each capability.
- Changes to the context boundary require another ADR.

