# Operations Delta

## ADDED Requirements

### Requirement: Initialize durable SQLite foundations

The service SHALL apply the initial schema migrations to a real SQLite file before accepting work and SHALL enable and verify `journal_mode=WAL`, foreign keys, and a bounded non-zero busy timeout (TC-1, TC-3, NFR-15). The schema SHALL support users, pending setup, channels, subscriptions, terms, activation watermarks, deliveries, retry state, and deletion reconciliation. The deployment SHALL run exactly one application process/writer against a persistent Docker disk and SHALL NOT run horizontal replicas.

#### Scenario: Initialize a new database

- **GIVEN** an empty writable SQLite path
- **WHEN** the service opens the database
- **THEN** all initial migrations are applied
- **AND** WAL, foreign keys, and the bounded busy timeout are active
- **AND** every required persistence aggregate is present

#### Scenario: Preserve state across restart

- **GIVEN** related subscription and delivery-deduplication records were committed
- **WHEN** the database connection and application process are closed and reopened against the same persistent file
- **THEN** the committed records remain readable with their relationships intact
- **AND** migrations are not applied twice

#### Scenario: Reject invalid foreign-key data

- **GIVEN** the migrated database has foreign-key enforcement enabled
- **WHEN** a record references a missing parent
- **THEN** SQLite rejects the write
- **AND** no partial aggregate is committed

### Requirement: Fail safely on invalid secret configuration

The service SHALL validate all required runtime configuration before opening external adapters (NFR-3, NFR-4). Missing or malformed Bot API credentials, MTProto credentials/session data, SQLite path, health authorization, or encryption material SHALL stop startup with an actionable field-level error that contains no secret value. Secrets SHALL be supplied at runtime and SHALL NOT be committed or logged.

#### Scenario: Reject missing configuration

- **GIVEN** one or more required configuration values are absent
- **WHEN** startup configuration is parsed
- **THEN** startup fails before Telegram or database traffic begins
- **AND** the error names invalid fields without echoing any supplied secret

#### Scenario: Accept complete configuration

- **GIVEN** every required value has a valid format and the SQLite path is under the persistent data directory
- **WHEN** startup configuration is parsed
- **THEN** it produces a typed immutable configuration
- **AND** later modules receive configuration explicitly rather than reading environment variables directly

### Requirement: Expose minimal protected local health state

The application SHALL maintain a protected health representation containing only overall, ingestion, and delivery status (NFR-5, NFR-17). Overall status SHALL be unhealthy whenever either pipeline is unhealthy. Unauthorized callers SHALL receive no dependency details. This local signal SHALL support, but SHALL NOT by itself claim, the deploy-gated external probe, sustained-alert, or monthly availability evidence required by NFR-9 and NFR-17.

#### Scenario: Return healthy minimal state to an authorized caller

- **GIVEN** ingestion and delivery are healthy
- **WHEN** a caller presents valid monitor authorization
- **THEN** health reports all three statuses as healthy
- **AND** it contains no token, session, message body, search term, database path, or raw identifier

#### Scenario: Combine a partial failure

- **GIVEN** ingestion is healthy and delivery is unhealthy
- **WHEN** health is evaluated
- **THEN** overall is unhealthy, ingestion is healthy, and delivery is unhealthy

#### Scenario: Deny an unauthorized caller

- **GIVEN** monitor authorization is absent or invalid
- **WHEN** health is requested
- **THEN** no health or dependency detail is returned

### Requirement: Audit the release runtime for prohibited AI components

The release gate SHALL deterministically inspect production dependencies, runtime configuration, endpoint allowlists, and ingestion/matching imports and SHALL reject any AI model SDK, model or vector endpoint, embedding client, semantic classifier, model artifact, or external AI inference service (FR-18, NFR-16, TC-4). Development assistance that is absent from the product runtime is outside the audit.

#### Scenario: Pass a deterministic runtime release

- **GIVEN** a release artifact contains only deterministic rule-based ingestion and matching components
- **WHEN** the no-AI audit runs
- **THEN** it records the inspected surfaces
- **AND** it passes without contacting an external service

#### Scenario: Reject a prohibited component

- **GIVEN** a production dependency, configuration key or value, endpoint, or ingestion/matching import identifies an AI or embedding runtime component
- **WHEN** the no-AI audit runs
- **THEN** the audit fails with the offending surface and location
- **AND** it does not expose secret configuration values

### Requirement: Document only an interim manual SQLite snapshot

The MVP operations guide SHALL use SQLite online backup or `VACUUM INTO` for a consistent manual snapshot and SHALL validate that the resulting database opens successfully. It SHALL explicitly state that scheduling, off-server storage, encryption, retention, restore rehearsal, and RPO/RTO guarantees are not provided and remain Future NFR-18.

#### Scenario: Validate a manual snapshot

- **GIVEN** an authorized operator follows the documented command against the running SQLite database
- **WHEN** the snapshot completes
- **THEN** it is consistent with WAL state and passes an integrity check
- **AND** the operator selects and protects any off-server destination

#### Scenario: Avoid a false production-safety claim

- **GIVEN** automated off-server backup is not configured
- **WHEN** the operator reads the runbook
- **THEN** it warns that VPS persistent-disk loss loses service data
- **AND** it makes no backup, retention, RPO, or RTO claim

