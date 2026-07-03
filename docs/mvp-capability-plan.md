# MVP Capability Change Plan

**Step 4 of the SDD process** — split the approved MVP into capability changes
that the delivery loop executes one-by-one (proposal → spec deltas → design →
tasks → implementation → tests → review gate → archive).

Inputs: `docs/product-brief.md`, `docs/requirements.md`, and the six baseline
specifications under `openspec/specs/`.

The customer approved this implementation sequence (G3) on 2026-07-03. Slice 1
is the current delivery slice.

## 1. Slicing principles

1. Each slice owns one cohesive capability and can be designed, built, tested,
   reviewed, and archived as a unit.
2. Dependencies are explicit and acyclic. Shared contracts and migrations land
   before consumers; no slice depends on a later slice.
3. Every MVP functional requirement has exactly one owning slice. A spec may
   cite another slice's FR as a dependency, but that citation does not transfer
   ownership.
4. Domain NFRs travel with the relevant slices. Cross-cutting NFRs apply to
   every slice and do not have exclusive owners.
5. Parallel execution is allowed only for disjoint modules with no concurrent
   migration or shared-module edits. Unproven independence means serialization.
6. Change folders use kebab-case `add-<capability>` names under
   `openspec/changes/`.

## 2. Capability changes

| # | Change name | Baseline specs touched | MVP FRs owned | NFRs travelled | Depends on | Execution |
|---|---|---|---|---|---|---|
| 1 | `add-foundations-and-operations` | `operations`; enabling contracts for all specs | — | NFR-3, NFR-4, NFR-5, NFR-9, NFR-15, NFR-16, NFR-17 | — | **serialize** — initial schema, migrations, configuration, and shared contracts |
| 2 | `add-bot-interaction` | `bot-interaction` | FR-1–FR-5 | NFR-1, NFR-2, NFR-3, NFR-5, NFR-12–NFR-15 | 1 | **parallel-safe with 3** after slice 1 — interaction/i18n modules only; stop and serialize if either slice needs a shared-contract or migration change |
| 3 | `add-deterministic-matching` | `deterministic-matching` | FR-12–FR-18 | NFR-5–NFR-7, NFR-15, NFR-16 | 1 | **parallel-safe with 2** after slice 1 — pure matching modules and corpus/benchmark tests only |
| 4 | `add-channel-ingestion-and-delivery` | `channel-ingestion-delivery`; operational integration points | FR-11, FR-19–FR-22 | NFR-3–NFR-5, NFR-8–NFR-11, NFR-15, NFR-17 | 1, 3 | **serialize** — shared persistence, MTProto lifecycle, delivery outbox, and external adapters |
| 5 | `add-subscription-setup` | `subscription-setup`; interaction and ingestion contracts | FR-6–FR-10, FR-27, FR-28 | NFR-1–NFR-3, NFR-5, NFR-10–NFR-15 | 1, 2, 3, 4 | **serialize** — coordinates shared interaction state, canonical matching, subscription persistence, and monitoring activation |
| 6 | `add-data-lifecycle` | `data-lifecycle`; interaction and ingestion integration points | FR-23–FR-26 | NFR-2, NFR-4, NFR-5, NFR-10, NFR-12, NFR-14, NFR-15 | 1, 2, 4, 5 | **serialize** — cross-aggregate deletion and monitoring reference counts |

**Cross-cutting NFRs every change MUST honor:** NFR-3 (secret handling),
NFR-5 (privacy-safe logs), and NFR-15 (strict TypeScript and green automated
quality/traceability gates). NFR-16's no-AI constraint also applies to every
runtime path, while slice 1 owns the release audit that proves it. Deploy-gated
NFR-4, NFR-8, NFR-9, and NFR-17 remain pending until production or a
representative deployment can provide the required measurements and evidence.
NFR-18 is Future work and is not an MVP release gate.

## 3. Dependency graph

```mermaid
flowchart LR
    foundations["1. add-foundations-and-operations"]
    bot["2. add-bot-interaction"]
    matching["3. add-deterministic-matching"]
    ingestion["4. add-channel-ingestion-and-delivery"]
    setup["5. add-subscription-setup"]
    lifecycle["6. add-data-lifecycle"]

    foundations --> bot
    foundations --> matching
    foundations --> ingestion
    matching --> ingestion
    bot --> setup
    matching --> setup
    ingestion --> setup
    foundations --> lifecycle
    bot --> lifecycle
    ingestion --> lifecycle
    setup --> lifecycle
```

**Critical path:** `add-foundations-and-operations` →
`add-deterministic-matching` → `add-channel-ingestion-and-delivery` →
`add-subscription-setup` → `add-data-lifecycle`.

**Parallelizable:** after slice 1, slices 2 and 3 may run concurrently in
isolated worktrees because their planned modules and tests are disjoint and
neither may add a migration. Re-run the complete validation battery after
merging them. Slices 4–6 remain serialized. If implementation reveals a shared
contract or migration change in slices 2 or 3, their parallel-safe designation
is revoked and they are serialized.

## 4. Per-change scope and exit criteria

### 4.1 `add-foundations-and-operations`

- **Scope in:** Node.js/strict TypeScript service composition; validated secret
  configuration; Drizzle/SQLite schema and initial migrations for users, pending
  setup, channels, subscriptions, terms, activation watermarks, deliveries,
  retries, and deletion reconciliation; adapter/clock/repository contracts;
  privacy-safe structured logging; protected health model; production
  operations, Docker persistent-disk setup and a manual consistent-snapshot
  runbook; automated no-AI runtime
  audit (NFR-16).
- **Scope out:** grammY conversations, lexical matching, live MTProto ingestion,
  user subscription flows, notification sending, and destructive commands.
- **Baseline spec impact:** implements `operations`; introduces only the shared
  contracts required by the other five unchanged baseline capabilities.
- **Definition of done:**
  - Initial migrations apply and roll back against a real SQLite file;
    `journal_mode=WAL`, foreign keys, and bounded `busy_timeout` are verified,
    and repository boundaries prevent cross-user unscoped access.
  - Missing/invalid secret configuration fails safely; secrets and protected
    content do not appear in test logs.
  - The runtime audit rejects AI SDKs, model/vector endpoints, and AI imports,
    and passes for the release artifact (NFR-16).
  - Health and availability procedures separate locally proven evidence from
    deploy-gated evidence. The manual snapshot runbook warns that it supplies
    no automated off-server protection or RPO/RTO guarantee.
  - Strict typecheck, lint, tests, build, OpenSpec validation, traceability, and
    the independent review gate pass.
- **Risks:** MTProto library/session storage and the transaction/outbox schema
  are ADR-worthy. SQLite requires exactly one process/writer and a persistent
  Docker disk; horizontal replicas are unsupported. Automated backup is Future.

### 4.2 `add-bot-interaction`

- **Scope in:** trusted grammY long-polling ingress; private-chat identity
  checks; `/start` shell and command routing; English/Ukrainian catalogs;
  `language_code` resolution and persisted locale; English command tokens;
  localized, actionable, privacy-safe errors (FR-1–FR-5).
- **Scope out:** `/add` state transitions, `/list` data, `/remove`,
  `/delete_data`, channel validation, matching, ingestion, and delivery.
- **Baseline spec impact:** implements `bot-interaction` against slice 1's
  identity, persistence, configuration, and logging contracts.
- **Definition of done:**
  - Tests prove trusted private-chat identity and reject group, channel,
    mismatched-sender, and cross-user inputs.
  - English and Ukrainian catalogs are complete; supported locale selection and
    English fallback are tested.
  - `/start` provides localized guidance without creating or advancing setup,
    and all fixed slash commands remain English.
  - User-facing failures are actionable and localized without exposing internal
    errors or protected content.
  - The full local validation battery and independent review gate pass.
- **Risks:** grammY update-order/concurrency semantics must preserve the trusted
  ingress and identity boundary. Catalog ownership is shared by later features,
  so additions must extend rather than fork the catalog contract.

### 4.3 `add-deterministic-matching`

- **Scope in:** shared canonicalization/tokenization; deterministic Ukrainian,
  Russian, and English word-form normalization; exact term and ordered phrase
  occurrence; distinct-term 60% ceiling threshold; per-subscription isolation;
  no-AI matching enforcement; approved positive/negative corpus and performance
  benchmark (FR-12–FR-18).
- **Scope out:** semantic/synonym matching, configurable thresholds, OCR,
  transcription, media analysis, channel access, and Telegram delivery.
- **Baseline spec impact:** implements `deterministic-matching` as a pure domain
  module usable by setup and ingestion.
- **Definition of done:**
  - Shared canonicalization gives byte-identical results for setup terms and
    post content across case, NFKC, apostrophe, punctuation, and combining-mark
    cases.
  - Tests prove the supplied positive and negative examples, threshold
    boundaries, duplicate-term counting, phrase order, and subscription
    isolation.
  - The documented non-AI morphology corpus passes for the supported language
    rules, including `планується`/`планує`.
  - The repeatable reference benchmark matches one post against 10,000 relevant
    subscriptions within 1 second at p95 (NFR-7).
  - The full local validation battery and independent review gate pass.
- **Risks:** the morphology algorithm and pinned linguistic data/version are
  ADR-worthy because they determine false positives, false negatives, and
  reproducibility. Benchmark hardware and method must be recorded.

### 4.4 `add-channel-ingestion-and-delivery`

- **Scope in:** dedicated MTProto adapter; one monitoring relationship per
  canonical public channel; current-head activation watermarks; reconnect and
  access-state handling; new text/caption ingestion; album canonicalization;
  matcher invocation; exact-post links; Bot API notifications; durable
  per-subscription deduplication; minimal pending payload; bounded retry,
  retry-after, diagnostics, latency/health instrumentation (FR-11, FR-19–FR-22).
- **Scope out:** historical backfill, edited-post re-evaluation, restricted
  channels, media download/analysis, user setup UX, and deletion commands.
- **Baseline spec impact:** implements `channel-ingestion-delivery`, consuming
  slice 3's matcher and slice 1's persistence/operations contracts.
- **Definition of done:**
  - Real-adapter contract tests and fakes prove only post-activation text and
    captions are evaluated; history, edits, unsupported content, and duplicate
    album updates are ignored.
  - Matching notifications contain source, supported content, and a direct link
    to the exact triggering post; non-matches produce no notification.
  - Transactional deduplication survives repeated updates, retries, and process
    restarts without duplicate delivery.
  - Telegram failures use bounded exponential backoff, honor retry-after, keep
    a minimal protected retry payload, and record privacy-safe exhausted-failure
    diagnostics.
  - Local tests prove instrumentation; NFR-8/NFR-17 remain deploy-gated until
    p95 latency and sustained-health alert evidence exists. All local gates and
    independent review pass.
- **Risks:** MTProto catch-up/current-head races, Telegram flood limits, album
  canonicalization, and exactly-once effects over Bot API are high-risk.
  Adapter selection and transactional outbox semantics are ADR-worthy.

### 4.5 `add-subscription-setup`

- **Scope in:** `/add` and versioned pending setup; `@username`/`t.me`
  canonicalization; readable public-channel and exact-link validation; shared
  deterministic term canonicalization and limits; atomic subscription
  persistence/activation; truthful localized confirmation; `/list` with stable
  owned removal choices; restart recovery (FR-6–FR-10, FR-27, FR-28).
- **Scope out:** actual `/remove` execution, full-account deletion, block-event
  deletion, history, restricted channels, and future edit/pause controls.
- **Baseline spec impact:** implements `subscription-setup` and composes the
  already-delivered bot, matcher, monitoring, and foundation contracts.
- **Definition of done:**
  - Tests cover accepted and rejected channel forms, MTProto stable result-code
    mapping, exact-link availability, bounded validation retries, term limits,
    duplicate canonical terms, and actionable localized recovery.
  - Per-user update serialization and version checks prevent stale or concurrent
    setup transitions from activating twice; pending setup expiry is tested.
  - Subscription creation, the 20-active-subscription limit, duplicate
    rejection, channel-cap coordination, watermark creation, and monitoring
    activation are atomic against real SQLite.
  - `/list` exposes only the requesting user's subscriptions and stable removal
    choices; `/add` never mutates existing subscriptions.
  - Restart recovery plus the full local validation battery and independent
    review gate pass.
- **Risks:** atomic coordination between database activation and MTProto channel
  state is ADR-worthy. Telegram usernames can change, so canonical numeric
  identity must remain authoritative while public links remain valid.

### 4.6 `add-data-lifecycle`

- **Scope in:** owned `/remove`; confirmed `/delete_data`; private-chat
  `my_chat_member` block deletion; indefinite retention until an explicit
  lifecycle event; atomic cleanup of rules/delivery IDs/pending state;
  monitoring reference-count cleanup (FR-23–FR-26).
- **Scope out:** deletion triggered by merely clearing chat history (Telegram
  emits no usable event), time-based expiry of subscriptions/delivery IDs, and
  undelete/recovery of intentionally deleted user data.
- **Baseline spec impact:** implements `data-lifecycle` and integrates with bot
  identity, subscription persistence, channel monitoring, and operations.
- **Definition of done:**
  - `/remove` deletes only the selected subscription owned by the verified user,
    its terms and delivery identifiers, and updates monitoring atomically.
  - `/delete_data` requires explicit, expiring confirmation and atomically
    removes every user-owned record and pending interaction; stale/replayed or
    cross-user confirmations fail safely.
  - A verified private-chat block transition performs the same complete purge;
    irrelevant membership updates do not.
  - Retention tests prove no time-based deletion and restart-safe delivery-ID
    persistence until FR-23, FR-24, or FR-25 occurs.
  - All local gates and independent review pass. Automated backup/restore and
    RPO/RTO evidence remain explicitly outside MVP under Future NFR-18.
- **Risks:** any manual snapshot can contain data later deleted from live
  storage. Operators must protect and expire snapshots manually; automated
  deletion-safe recovery is Future work.

## 5. FR coverage check

| FR | Owning slice | FR | Owning slice | FR | Owning slice | FR | Owning slice |
|---|---|---|---|---|---|---|---|
| FR-1 | 2 | FR-8 | 5 | FR-15 | 3 | FR-22 | 4 |
| FR-2 | 2 | FR-9 | 5 | FR-16 | 3 | FR-23 | 6 |
| FR-3 | 2 | FR-10 | 5 | FR-17 | 3 | FR-24 | 6 |
| FR-4 | 2 | FR-11 | 4 | FR-18 | 3 | FR-25 | 6 |
| FR-5 | 2 | FR-12 | 3 | FR-19 | 4 | FR-26 | 6 |
| FR-6 | 5 | FR-13 | 3 | FR-20 | 4 | FR-27 | 5 |
| FR-7 | 5 | FR-14 | 3 | FR-21 | 4 | FR-28 | 5 |

Total: **28 MVP FRs across 6 slices**. Each FR appears exactly once; there are
no gaps or duplicate owners.

## 6. Sequencing

1. Deliver and archive slice 1.
2. Deliver slices 2 and 3 in parallel only under the conditions in section 3;
   merge them and run the full validation battery.
3. Deliver and archive slices 4, 5, and 6 serially in that order.
4. After every archive, run `npx openspec validate --all --strict` and the
   repository traceability/trajectory checks before starting a dependent slice.

Future-phase work is not part of this plan. Any scope addition requires a new
stable requirement ID and the applicable project-factory gate before delivery.
