# Design: Foundations and operations

## Decisions

### Runtime composition

Use one Node.js 22 strict-TypeScript process. Runtime configuration is parsed once at startup and passed into adapters; modules do not read `process.env` themselves. Startup fails before opening Telegram connections when a required value is absent or invalid.

### SQLite persistence

Use Drizzle with `better-sqlite3` against one file. Opening the database applies migrations and verifies `journal_mode=WAL`, `foreign_keys=ON`, and a bounded non-zero `busy_timeout`. The initial schema covers users, pending setup, channels, subscriptions, terms, activation watermarks, deliveries, retry state, and deletion reconciliation records. Foreign keys and transactions preserve aggregate boundaries; repository methods always require an owning user where user-owned data is read or changed.

The service supports exactly one process/writer and no horizontal replicas. The SQLite file lives at `/app/data/bot.sqlite` in Docker and `./data` is bind-mounted from the host.

### Operational boundaries

Structured logs use an allowlist of operational fields and redact secret values; message bodies, terms, Telegram sessions, and tokens are never logged. Protected health reports only overall, ingestion, and delivery state, and requires a constant-time check of the configured monitor token. Health state is locally testable; external probing, five-minute alert routing, and monthly availability evidence remain deploy-gated.

Graceful shutdown stops ingress before closing adapters and SQLite. Docker uses a multi-stage build, an unprivileged runtime user, a healthcheck, and `restart: unless-stopped`.

### Release audit and snapshots

A deterministic no-AI audit inspects production dependencies, runtime configuration keys/values, endpoint allowlists, and ingestion/matching imports. It fails closed on AI SDKs, model/vector clients, semantic classifiers, model artifacts, or AI inference endpoints (FR-18, NFR-16).

The runbook uses SQLite online backup or `VACUUM INTO`; it never recommends copying a live database file independently of WAL state. Validation opens the snapshot and performs an integrity check. The operator owns destination, encryption, transfer, retention, and deletion; automated off-server backup and RPO/RTO proof remain Future NFR-18.

## Verification strategy

- Unit tests cover strict configuration, protected/redacted health output, and the no-AI audit.
- Real-file SQLite integration tests cover migration, PRAGMAs, foreign keys, and durability after close/reopen.
- A per-slice smoke flow writes related records, reopens the file, verifies durable state, and cleans up.
- Container and runbook checks verify one replica, persistent bind mount, unprivileged execution, healthcheck, and consistent snapshot instructions.

