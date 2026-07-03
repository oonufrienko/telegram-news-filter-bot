# Change: Add foundations and operations

## Why

The MVP needs a safe, persistent single-process foundation before Telegram interaction, matching, ingestion, or lifecycle behavior can be implemented. The approved deployment uses SQLite on a persistent Docker disk and must prove its local operational constraints without claiming deploy-gated availability or Future backup guarantees.

## What Changes

- Add strict environment configuration for Telegram credentials, the SQLite path, and protected health access.
- Add the initial Drizzle/SQLite schema and migrations for all MVP persistence aggregates.
- Enforce SQLite WAL, foreign keys, bounded busy timeout, and one application writer.
- Add privacy-safe structured logging, protected health state, graceful shutdown, and a single-container Docker deployment.
- Add an automated release audit that rejects AI runtime dependencies, configuration, endpoints, and imports.
- Document a manual consistent SQLite snapshot procedure and its explicit limitations.

## Impact

- Affected spec: `operations`
- Affected code: configuration, persistence, service bootstrap, health, logging, release audit, Docker/Compose, and operator documentation
- No bot conversations, matching, live Telegram adapters, or destructive user commands are implemented in this change.

