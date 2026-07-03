# Operations Specification

## Purpose

This capability defines the production evidence required to operate the Telegram news-filter service. It owns monthly availability, protected health monitoring and alerting, SQLite runtime safety, and verification of the approved runtime constraints. Automated off-server backup, retention, restore rehearsal, deletion-safe recovery, and RPO/RTO guarantees are Future work under NFR-18.

## Requirements

### Requirement: Measure 99.5 percent monthly availability

The production service SHALL achieve at least 99.5% availability in each calendar month (NFR-9). Availability SHALL be calculated as `healthy eligible minutes / total eligible minutes × 100`, using an external or independently hosted probe at least once per minute. A minute is healthy only when the deployed service's protected health signal reports that both ingestion and delivery are operational; a minute with no probe result SHALL count as unavailable unless it is an approved exclusion.

Eligible minutes SHALL exclude only documented planned-maintenance intervals and documented Telegram platform outages that prevent the required Telegram operations. Planned maintenance SHALL be recorded with start, end, and operator approval before the interval begins. A Telegram outage exclusion SHALL have start/end timestamps and corroborating Telegram status evidence or sustained platform-error evidence. Deployment failures, database failures, exhausted service resources, operator mistakes, and failures of infrastructure controlled by the operator SHALL count as unavailable.

#### Scenario: Calculate a compliant month

- **GIVEN** independently recorded one-minute health observations for a complete calendar month
- **AND** every excluded minute has qualifying planned-maintenance or Telegram-outage evidence
- **WHEN** the monthly availability report is generated
- **THEN** it subtracts only qualifying excluded minutes from the denominator
- **AND** it divides healthy eligible minutes by total eligible minutes
- **AND** it marks NFR-9 satisfied only when the result is at least 99.5%

#### Scenario: Count an internal failure as unavailable

- **GIVEN** ingestion or delivery is unhealthy because of an application, SQLite, deployment, capacity, or operator-controlled infrastructure failure
- **WHEN** the affected minute is classified for the monthly report
- **THEN** that minute remains in the eligible denominator
- **AND** it is counted as unavailable

#### Scenario: Exclude a documented Telegram outage

- **GIVEN** required Bot API or MTProto operations fail during a Telegram platform outage
- **AND** the interval has timestamped corroborating platform-status or sustained platform-error evidence
- **WHEN** monthly availability is calculated
- **THEN** only the evidenced outage interval is excluded from eligible minutes
- **AND** the evidence is retained with the monthly report

#### Scenario: Do not exclude undocumented maintenance

- **GIVEN** the service is unavailable during work that was not approved and recorded before it began
- **WHEN** monthly availability is calculated
- **THEN** the affected minutes count as eligible unavailable minutes

#### Scenario: Retain auditable availability evidence

- **GIVEN** a calendar month has ended
- **WHEN** the operator reviews availability
- **THEN** the report identifies the UTC measurement period, probe interval, healthy and unavailable eligible minutes, every exclusion and its evidence, the calculation, and the resulting percentage
- **AND** an operator can reproduce the reported result from retained probe observations and exclusions

### Requirement: Expose protected health and alert sustained failures

The production deployment SHALL expose a non-public or access-controlled health signal (NFR-17). The signal SHALL independently report overall status plus ingestion and delivery status, and SHALL be unhealthy when either pipeline cannot perform its required work. Monitoring SHALL notify an operator when ingestion or delivery remains continuously unhealthy for five minutes; recovery before five continuous minutes SHALL reset that pipeline's timer.

#### Scenario: Authorized monitor reads health

- **GIVEN** an authorized production monitor requests the health signal
- **WHEN** ingestion and delivery are operational
- **THEN** the signal reports overall healthy, ingestion healthy, and delivery healthy
- **AND** it exposes no Telegram token, MTProto session data, database credential, post body, or search term

#### Scenario: Reject unauthorized health access

- **GIVEN** the health signal is reachable through an access-controlled route
- **WHEN** a request lacks valid monitor authorization
- **THEN** the service returns no health details
- **AND** the request cannot retrieve secrets or operational dependency data

#### Scenario: Alert after five continuous unhealthy minutes

- **GIVEN** ingestion or delivery first becomes unhealthy at time T
- **WHEN** that same pipeline remains unhealthy through T plus five minutes
- **THEN** monitoring sends an operator alert no later than the first monitoring evaluation after T plus five minutes
- **AND** the alert identifies the affected pipeline, first-failure time, and current status without sensitive content

#### Scenario: Reset the alert timer after recovery

- **GIVEN** a pipeline has been unhealthy for less than five minutes
- **WHEN** it returns to healthy before the threshold
- **THEN** monitoring sends no five-minute sustained-failure alert for that interval
- **AND** a later failure starts a new continuous-unhealthy timer

#### Scenario: Report partial pipeline failure

- **GIVEN** ingestion is healthy and delivery is unhealthy
- **WHEN** the health signal is evaluated
- **THEN** it reports ingestion healthy, delivery unhealthy, and overall unhealthy
- **AND** the delivery alert timer advances while the ingestion alert timer does not

### Requirement: Document the interim manual SQLite snapshot procedure

The MVP SHALL document how an authorized operator can create a consistent manual SQLite snapshot using SQLite's online backup mechanism or `VACUUM INTO`, copy it to operator-selected protected storage, and validate that the snapshot opens successfully. The procedure SHALL state that scheduling, off-server storage, encryption, retention automation, restore rehearsal, and RPO/RTO guarantees are not provided by the MVP (Future NFR-18). It SHALL warn that without an off-server copy, loss of the VPS persistent disk loses service data and the deployment is not fully production-safe.

#### Scenario: Take an optional manual consistent snapshot

- **GIVEN** the single application container and SQLite database are operating
- **WHEN** an authorized operator follows the documented manual snapshot procedure
- **THEN** SQLite creates a consistent snapshot without copying a live database file together with mismatched WAL state
- **AND** the operator can validate the snapshot without application logs exposing its content

#### Scenario: State the missing production guarantee

- **GIVEN** automated off-server backup and restore controls have not been implemented
- **WHEN** the operator reads the deployment or snapshot runbook
- **THEN** it identifies NFR-18 as Future and makes no backup, retention, RPO, or RTO claim
- **AND** it warns that a local-only snapshot does not protect against VPS disk loss

#### Scenario: Keep snapshot policy operator-owned

- **GIVEN** the MVP includes no automated snapshot schedule or remote destination
- **WHEN** a manual snapshot is created
- **THEN** destination protection, transfer, retention, and deletion remain explicit operator responsibilities
- **AND** the application does not report Future NFR-18 as proven

### Requirement: Keep automated restore and RPO/RTO proof deferred (Future)

Future implementations SHALL provide automated restore rehearsal and explicit
RPO/RTO guarantees as defined by Future NFR-18. All scenarios in this section
are deferred and are not MVP release requirements; the MVP SHALL NOT claim
those guarantees from a manual snapshot.

#### Scenario: Restore within objectives

- **GIVEN** a production recovery exercise or incident starts at time T
- **AND** a valid encrypted backup no older than 24 hours is available
- **WHEN** the documented restore procedure is executed in an isolated target
- **THEN** the database becomes consistent and service-usable by T plus four hours
- **AND** the measured recovery point is no more than 24 hours before T
- **AND** the restore evidence records both achieved measurements and validation results

#### Scenario: Fail restore proof when an objective is missed

- **GIVEN** a restore rehearsal exceeds four hours or its recovered point is more than 24 hours old
- **WHEN** the operator records the result
- **THEN** NFR-18 is not marked proven
- **AND** production readiness remains failed until a corrective rehearsal meets both objectives

#### Scenario: Validate restored deduplication state

- **GIVEN** a restored subscription had completed delivery identifiers at the selected recovery point
- **WHEN** the restored database is validated
- **THEN** those identifiers remain associated with the correct subscription
- **AND** restart-safe deduplication can prevent repeat delivery of those restored completed posts

### Requirement: Prevent restore from resurrecting deleted lifecycle data (Future)

As a Future NFR-18 recovery control, every single-subscription deletion performed under FR-23 SHALL produce an opaque subscription tombstone, and every complete user deletion performed under FR-24 or FR-25 SHALL produce an opaque user tombstone. This Future requirement and all scenarios in this section cross-reference those lifecycle behaviors without redefining their MVP command, confirmation, ownership, or cascade semantics; they are not MVP release requirements.

Each tombstone SHALL be appended to a durable deletion journal protected independently from database rollback before the corresponding live deletion is allowed to commit. An implementation MAY use a transactional outbox only if deletion success cannot be committed or acknowledged until that outbox record has been durably replicated to the independent journal. If journal append or independent replication fails, the live deletion SHALL abort without partial deletion. A tombstone SHALL become applicable only to its correlated committed deletion; an aborted deletion SHALL NOT create an applicable restore cutoff.

User and subscription tombstones SHALL use keyed, non-reversible subject tokens rather than recoverable Telegram user IDs or subscription identifiers and SHALL contain only their type, deletion cutoff, key version, and correlation data required for reconciliation. The versioned HMAC keys SHALL be encrypted, access-controlled, and retained for the full backup-retention plus restore interval; key rotation SHALL preserve every key version needed to evaluate any retained tombstone or restorable backup. The journal, applicable tombstones, and required key versions SHALL remain available for at least that same full interval.

Every production restore SHALL reconcile the restored database against all applicable subscription and user tombstones before the service can accept traffic. Subscription reconciliation SHALL delete the restored subscription, its rules, and its delivery identifiers covered by the cutoff while preserving unrelated subscriptions. User reconciliation SHALL delete restored user records, subscriptions, rules, delivery identifiers, and pending interaction state covered by the cutoff.

#### Scenario: Abort deletion when journal durability fails

- **GIVEN** a deletion under FR-23, FR-24, or FR-25 is ready to commit
- **WHEN** its tombstone cannot be appended and independently persisted, or an outbox record cannot be independently replicated
- **THEN** the live deletion transaction aborts without deleting any covered record
- **AND** the operation is not reported as successfully deleted

#### Scenario: Commit deletion only after its tombstone is durable

- **GIVEN** a deletion under FR-23, FR-24, or FR-25 is ready to commit
- **WHEN** its typed tombstone has been durably appended to the independent journal, or its transactional outbox record has received independent durable-replication acknowledgement
- **THEN** the corresponding live deletion may commit
- **AND** the applicable tombstone is correlated with that committed deletion cutoff

#### Scenario: Do not apply an aborted deletion tombstone

- **GIVEN** a prepared journal or outbox record exists for a deletion whose live transaction did not commit
- **WHEN** restore reconciliation evaluates deletion records
- **THEN** it does not treat that record as an applicable deletion cutoff
- **AND** it records no successful deletion evidence for the aborted operation

#### Scenario: Reconcile a removed subscription newer than the backup

- **GIVEN** a user removed one subscription under FR-23 after the selected backup recovery point
- **AND** the selected backup still contains that subscription, its rules, and its delivery identifiers
- **WHEN** the backup is restored
- **THEN** pre-traffic reconciliation matches the restored subscription to its independently retained opaque subscription tombstone
- **AND** it deletes that restored subscription, its rules, and its delivery identifiers covered by the cutoff
- **AND** it preserves the user's unrelated subscriptions and their data

#### Scenario: Reconcile a deletion newer than the backup

- **GIVEN** a user completed `/delete_data` or blocked the bot after the selected backup recovery point
- **AND** the selected backup still contains that user's data
- **WHEN** the backup is restored
- **THEN** pre-traffic reconciliation matches the restored subject to the independently retained opaque tombstone
- **AND** it deletes all resurrected user records, subscriptions, rules, delivery identifiers, and pending interaction state covered by the cutoff
- **AND** no restored data for that deletion can be read or processed by the service

#### Scenario: Preserve data created after an older deletion cutoff

- **GIVEN** an opaque tombstone records a completed deletion cutoff
- **AND** the same Telegram user later starts the bot and creates new data after that cutoff
- **WHEN** a restore containing both lifecycle periods is reconciled
- **THEN** reconciliation removes only records covered by the deletion cutoff
- **AND** it preserves valid records created after the cutoff

#### Scenario: Block traffic when reconciliation cannot complete

- **GIVEN** a database restore completes but the deletion journal, an applicable tombstone, or a required HMAC key version is unavailable, or tombstone reconciliation fails
- **WHEN** the service evaluates readiness
- **THEN** it remains unavailable for user, ingestion, and delivery traffic
- **AND** it reports restore reconciliation unhealthy through the protected health signal
- **AND** it alerts an operator without exposing subject identifiers

#### Scenario: Reconcile across HMAC key rotation

- **GIVEN** retained tombstones and a restorable backup require an older HMAC key version
- **AND** a newer key version is active for new tombstones
- **WHEN** restore reconciliation runs
- **THEN** it selects the protected key version recorded by each retained tombstone
- **AND** it evaluates both old and new applicable tombstones successfully
- **AND** it does not expose raw user or subscription identifiers in the journal or evidence

#### Scenario: Prove deletion-safe restore

- **GIVEN** an isolated restore rehearsal includes a fixture subscription deleted under FR-23 and fixture users deleted under FR-24 and FR-25 after the backup point
- **WHEN** reconciliation and restore validation complete
- **THEN** queries and service-level checks find none of the subscription fixture's deleted subscription, rules, or delivery identifiers
- **AND** they find none of the deleted user fixtures' user records, subscriptions, rules, delivery identifiers, or pending interaction state
- **AND** retained restore evidence records that deletion reconciliation passed

### Requirement: Enforce the approved service stack

The MVP SHALL run on Node.js 22 or newer and SHALL use strict TypeScript, Vitest, ESLint, Drizzle ORM, and SQLite through `better-sqlite3` (TC-1). It SHALL use one application process/writer and a SQLite file on a persistent Docker disk, enable WAL, foreign keys, and a bounded busy timeout, and SHALL NOT run horizontal replicas (TC-3). The Telegram bot chat interface SHALL use grammY with Telegram's Bot API (TC-2). Release evidence SHALL record the runtime version and show successful strict compilation, lint, unit/integration tests, and production build; substituting a browser UI or a different bot-interface framework is outside MVP scope.

#### Scenario: Verify the release toolchain

- **GIVEN** an MVP release candidate
- **WHEN** the release gate runs in the declared production toolchain
- **THEN** the recorded Node.js major version is 22 or newer
- **AND** strict TypeScript compilation, ESLint, Vitest unit/integration tests, and the production build pass
- **AND** SQLite integration tests verify migrations, WAL, foreign keys, busy timeout, and persistence across process restart

#### Scenario: Verify the bot interface adapter

- **GIVEN** the release dependency manifest and bot bootstrap
- **WHEN** the architecture gate inspects the Telegram chat interface
- **THEN** it finds grammY as the Bot API framework
- **AND** user interaction and notification delivery use Telegram's Bot API

### Requirement: Prohibit AI runtime dependencies

Matching SHALL remain deterministic and rule-based, and the product implementation SHALL contain no AI model, AI SDK, embedding/vector API, semantic classifier, or external AI inference service in its runtime path (TC-4, NFR-16). The release gate SHALL audit production runtime dependencies, configuration keys, network endpoint allowlists, and ingestion/matching imports and SHALL fail on any such component. Build-time development assistance does not become a product runtime dependency and is outside this audit.

#### Scenario: Pass the no-AI runtime audit

- **GIVEN** an MVP release candidate
- **WHEN** the automated runtime audit inspects production dependencies, configuration, allowed endpoints, and ingestion/matching imports
- **THEN** it finds no AI model SDK, embedding or vector client, semantic classifier, model artifact, or AI inference endpoint
- **AND** it records the inspected release artifact and a passing result

#### Scenario: Reject an AI runtime component

- **GIVEN** a production dependency, configuration entry, endpoint, or ingestion/matching import invokes an AI or embedding service
- **WHEN** the runtime audit runs
- **THEN** the release gate fails
- **AND** the release cannot be promoted until that runtime component is removed

### Requirement: Prove new-post-only ingestion boundaries

Operational and release evidence SHALL prove that a subscription processes only posts first observed after activation and does not perform historical backfill or edited-post re-evaluation (TC-8). Reconnection, restart, synchronization, and restore SHALL preserve the activation boundary and SHALL NOT turn older or edited posts into eligible new posts.

#### Scenario: Reject pre-activation posts after restart or reconnect

- **GIVEN** a subscription has a persisted activation boundary
- **AND** channel posts predate that boundary
- **WHEN** restart, reconnection, or synchronization returns those posts
- **THEN** the ingestion path does not submit them for matching or delivery
- **AND** test evidence records the preserved activation boundary and suppressed post identifiers

#### Scenario: Reject edited-post re-evaluation

- **GIVEN** a post was previously observed
- **WHEN** Telegram later reports an edit to that post
- **THEN** the ingestion path does not re-evaluate or deliver the edit
- **AND** release evidence includes a passing edited-post suppression test

#### Scenario: Preserve the boundary after database restore

- **GIVEN** an active subscription and its activation boundary are recovered from backup
- **WHEN** channel ingestion resumes after deletion reconciliation and readiness validation
- **THEN** only posts first observed after the recovered activation boundary are eligible
- **AND** restore validation proves that no historical backfill was initiated

## Explicit Exclusions

The MVP does not provide a public health dashboard, historical channel backfill, edited-post re-evaluation, browser UI, AI-assisted matching, embeddings, semantic classification, automated off-server backup, retention automation, restore rehearsal, or RPO/RTO guarantees. Telegram platform outages and pre-approved planned maintenance are availability-calculation exclusions only when the required evidence exists; they do not waive MVP health monitoring or incident records.
