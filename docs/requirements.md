# Requirements — Telegram News Filter Bot

Status: **Approved for MVP implementation on 2026-07-03**. IDs are stable and
must not be renumbered.

## Functional Requirements (FR)

### Bot interaction and localization

| ID | Phase | Area | Description |
|---|---|---|---|
| FR-1 | MVP | Bot interaction | The system shall let a Telegram user start and complete the monitoring setup in a private chat with the bot. |
| FR-2 | MVP | Localization | The system shall select supported user-facing message text from the Telegram user's `language_code`. |
| FR-3 | MVP | Localization | The system shall use English for slash-command identifiers and other fixed machine-facing command tokens. |
| FR-4 | MVP | Localization | The system shall fall back to English when `language_code` is absent or unsupported. |
| FR-5 | MVP | Guidance | The system shall provide localized instructions and localized validation errors for each setup step. |

### Channel and rule setup

| ID | Phase | Area | Description |
|---|---|---|---|
| FR-6 | MVP | Channel setup | The system shall accept a public Telegram channel reference as an `@username` or `t.me` link. |
| FR-7 | MVP | Channel setup | The system shall verify that the configured Telegram access adapter can read the submitted channel before activating monitoring. |
| FR-8 | MVP | Rule setup | The system shall accept a comma-separated list of one or more non-empty search terms for the submitted channel. |
| FR-9 | MVP | Subscription | The system shall persist the Telegram user, channel, configured terms, and activation state as one independent subscription. |
| FR-10 | MVP | Confirmation | The system shall tell the user when a subscription becomes active and shall not claim success when channel or term validation fails. |

### Monitoring and deterministic matching

| ID | Phase | Area | Description |
|---|---|---|---|
| FR-11 | MVP | Monitoring | The system shall evaluate supported textual content from new channel posts received after the subscription becomes active. |
| FR-12 | MVP | Text normalization | The system shall apply Unicode normalization and locale-independent case folding to both configured terms and post text before comparison. |
| FR-13 | MVP | Word forms | The system shall use a documented deterministic, non-AI word-form normalization algorithm so inflected equivalents such as the example's `планується` and `планує` can match. |
| FR-14 | MVP | Match rule | The system shall classify a post as matching when at least 60% of the user's distinct normalized terms occur in the post, rounding the required count up. |
| FR-15 | MVP | Match rule | The system shall not classify a post as matching when fewer than the rounded-up required number of distinct terms occur. |
| FR-16 | MVP | Match rule | The system shall count each configured term at most once per post, regardless of how many times it occurs. |
| FR-17 | MVP | Isolation | The system shall evaluate each subscription only against its own channel and terms. |
| FR-18 | MVP | Prohibited processing | The system shall perform ingestion and relevance matching without an AI model, generative AI API, embedding service, or AI-based classifier. |

### Notification delivery

| ID | Phase | Area | Description |
|---|---|---|---|
| FR-19 | MVP | Delivery | For each matching post, the system shall send the subscribing user a Telegram notification containing the source channel, supported post text or caption, and a direct link to the exact channel post that triggered the match. |
| FR-20 | MVP | Delivery | The system shall not send a notification for a post that does not meet FR-14. |
| FR-21 | MVP | Deduplication | The system shall deliver a given channel post at most once per subscription, including across process restarts and repeated Telegram updates. |
| FR-22 | MVP | Failure handling | When Telegram temporarily rejects a delivery, the system shall retry without bypassing FR-21 and shall record a diagnosable failure if retries are exhausted. |

### Subscription and data lifecycle

| ID | Phase | Area | Description |
|---|---|---|---|
| FR-23 | MVP | Subscription lifecycle | The system shall provide an English `/remove` command that lets a user delete a selected subscription and all delivery identifiers belonging to it. |
| FR-24 | MVP | Data deletion | The system shall provide an English `/delete_data` command that, after explicit confirmation, permanently deletes the user's subscriptions, rules, delivery identifiers, and user record. |
| FR-25 | MVP | Automatic deletion | When Telegram reports through a private-chat `my_chat_member` update that a user blocked the bot, the system shall permanently delete that user's subscriptions, rules, delivery identifiers, and user record. |
| FR-26 | MVP | Retention | The system shall retain subscription configuration and delivery identifiers without a time-based expiry until they are deleted under FR-23, FR-24, or FR-25. |
| FR-27 | MVP | Subscription lifecycle | The system shall provide an English `/list` command that lists only the requesting user's active and inactive subscriptions with stable choices for removal. |
| FR-28 | MVP | Subscription lifecycle | The system shall provide an English `/add` command that begins a new channel-and-terms setup without modifying existing subscriptions. |

No Future functional requirement is approved. Candidate features mentioned in
the brief require new appended IDs if accepted; existing IDs must not be reused.

## Non-Functional Requirements (NFR)

The `Verification` tag determines whether a release gate can prove the item
locally or must retain it as pending until a deployed environment is measured.
Numeric values below are approved MVP targets.

| ID | Phase | Verification | Area | Description |
|---|---|---|---|---|
| NFR-1 | MVP | local-verifiable | Authentication | The system shall treat the Telegram user ID supplied by verified Telegram updates as the user identity; it shall introduce no password or separate end-user session in MVP. |
| NFR-2 | MVP | local-verifiable | Authorization | Automated tests shall prove that one Telegram user cannot read, modify, or receive another user's subscription through bot interactions. |
| NFR-3 | MVP | local-verifiable | Secrets | Bot tokens, MTProto credentials/session data when applicable, and database credentials shall be supplied through secret configuration and shall not be committed to source control or emitted in logs. |
| NFR-4 | MVP | deploy-gated | Secrets | Production secret values and MTProto session data shall be encrypted at rest and access-limited to the running service and authorized operators. |
| NFR-5 | MVP | local-verifiable | Privacy | Application logs shall omit message bodies, search terms, Telegram tokens, session data, and other credentials; identifiers shall be minimized or redacted where practical. |
| NFR-6 | MVP | local-verifiable | Correctness | Automated tests shall cover the supplied positive and negative examples, case differences, Unicode text, threshold boundaries, duplicate updates, and restart-safe deduplication. |
| NFR-7 | MVP | local-verifiable | Performance | On reference development hardware, matching one post against 10,000 active subscriptions for that channel shall complete within 1 second at p95 in a repeatable benchmark. |
| NFR-8 | MVP | deploy-gated | Delivery latency | Under normal Telegram and database operation, 95% of matching notifications shall be submitted to Telegram within 30 seconds after the service receives the channel post. |
| NFR-9 | MVP | deploy-gated | Availability | The deployed service shall achieve 99.5% monthly availability, excluding Telegram platform outages and planned maintenance. |
| NFR-10 | MVP | local-verifiable | Recovery | After a process restart, persisted subscriptions shall resume without manual recreation and previously completed deliveries shall remain deduplicated for the subscription's full lifetime. |
| NFR-11 | MVP | local-verifiable | Telegram resilience | Telegram API calls shall use bounded retries with exponential backoff and respect flood-limit/retry-after responses. |
| NFR-12 | MVP | local-verifiable | Localization | The MVP shall provide complete English and Ukrainian user-facing message catalogs, use English fallback, and have tests that reject missing translation keys. |
| NFR-13 | MVP | local-verifiable | Compatibility | Bot messages and controls shall use Telegram Bot API features supported by current official Telegram mobile and desktop clients; MVP has no browser UI requirement. |
| NFR-14 | MVP | local-verifiable | Usability | Validation errors shall identify the failed setup field and give the user a concrete recovery action without exposing internal errors. |
| NFR-15 | MVP | local-verifiable | Maintainability | TypeScript shall compile in strict mode and automated unit/integration tests, linting, and coverage/traceability gates shall pass before release. |
| NFR-16 | MVP | local-verifiable | AI prohibition | The runtime dependency/configuration audit shall find no AI model SDK, embedding API, or AI inference endpoint in the ingestion or matching path. |
| NFR-17 | MVP | deploy-gated | Operations | The production deployment shall expose a non-public or access-controlled health signal and alert an operator when ingestion or delivery remains unhealthy for 5 minutes. |
| NFR-18 | Future | deploy-gated | Backup and recovery | Automated encrypted off-server SQLite backups, retention, restore rehearsals, and explicit RPO/RTO guarantees are deferred. Until implemented, operators may take documented manual consistent snapshots, and the service is not fully production-safe against loss of the VPS persistent disk. |

## Constraints

### Technical Constraints (TC)

| ID | Phase | Description |
|---|---|---|
| TC-1 | MVP | The service stack is Node.js 22+, strict TypeScript, Vitest, ESLint, Drizzle ORM, and SQLite through `better-sqlite3`. |
| TC-2 | MVP | The bot chat interface uses grammY and Telegram's Bot API. |
| TC-3 | MVP | One SQLite database on a persistent Docker disk stores subscriptions and durable delivery deduplication state; WAL, foreign keys, and a bounded busy timeout are enabled, and only one application process/writer and no horizontal replicas are supported. |
| TC-4 | MVP | Matching is deterministic and rule-based; AI tools and external AI services are out of scope for the product implementation. |
| TC-5 | MVP | Channel ingestion uses one dedicated MTProto service account for arbitrary readable public channels; Bot API is used for user interaction and notification delivery. |
| TC-6 | MVP | If MTProto is approved, it uses one dedicated least-privilege service account and operator-supplied `api_id`, `api_hash`, and protected session data; end users never provide Telegram account credentials. |
| TC-7 | MVP | The recommended MVP processes post text and media captions only; downloading media, OCR, speech recognition, and image analysis are excluded. |
| TC-8 | MVP | The recommended MVP processes posts first observed after activation; historical backfill and edited-post re-evaluation are excluded. |
| TC-9 | MVP | The recommended MVP channel scope is public channels readable by the selected adapter; private, paid, and otherwise restricted channels are excluded. |
| TC-10 | Future | A web administration UI, semantic/synonym matching, user-selectable thresholds, history scanning, edited-post processing, and media-content extraction require separate future requirements and are not part of MVP. |

### Business Constraints (BC)

| ID | Phase | Description |
|---|---|---|
| BC-1 | MVP | Phase 1 requirements and proposed defaults require explicit customer scope sign-off before capability implementation begins. |
| BC-2 | MVP | Scope changes append new stable requirement IDs or explicitly mark existing rows changed; accepted IDs are never renumbered or silently redefined. |
| BC-3 | MVP | The operator is responsible for lawful channel access and compliance with Telegram terms and applicable privacy/data-retention rules. |
| BC-4 | MVP | The initial product is delivered as a Telegram bot/service; separate web or native applications are outside MVP. |
| BC-5 | Future | Future candidates are not delivery commitments until separately clarified, numbered, and signed off. |

## Assumptions & Notes

1. **RESOLVED — channel reach:** The service monitors arbitrary readable public
   channels through one dedicated MTProto service account. Bot API handles user
   chat and notification delivery.
2. **RESOLVED — matching semantics:** The examples imply a threshold rather
   than AND/OR matching: three of five concepts match; two of five do not.
   The rule is `ceil(0.60 × distinct terms)`.
3. **RESOLVED — word forms:** The explicit `планується`/`планує` variation
   requires deterministic morphological normalization. The exact supported
   languages and algorithm still need a technical specification and acceptance
   corpus; substring matching is not assumed because it creates avoidable false
   positives.
4. **RESOLVED — phrase format:** Commas delimit terms/concepts. A multi-word
   item between commas is treated as one phrase and must occur in normalized
   order. Duplicate and empty items are discarded before the threshold is
   calculated.
5. **RESOLVED — localization:** “Service phrases in English” means stable
   slash commands such as `/start` remain English, while explanatory messages
   are localized. MVP catalogs are Ukrainian and English, with English
   fallback; supporting every Telegram `language_code` is not assumed.
6. **RESOLVED — content and source link:** MVP matches post text and media
   captions. Media files are not copied or analyzed. Every delivered notification
   must contain a direct link to the exact public-channel post that triggered the
   match; a channel that cannot provide such a link cannot be activated in MVP.
7. **RESOLVED — time boundary:** Only posts observed after successful
   subscription activation are evaluated. History and edited posts are ignored.
8. **RESOLVED — lifecycle:** `/remove` deletes one selected subscription and its
   delivery identifiers. `/delete_data` permanently deletes all data belonging
   to the user after confirmation. A private-chat `my_chat_member` update that
   reports the bot was blocked triggers the same complete deletion. Telegram
   does not notify bots when a user merely deletes the chat history without
   blocking the bot, so that action alone cannot trigger server-side deletion.
9. **RESOLVED — scale and SLOs:** The targets are 10,000 active subscriptions
   per channel, 30-second p95 delivery, and 99.5% monthly availability.
10. **RESOLVED — retention:** Retain active subscription configuration and
    delivery identifiers without time expiry until the user removes the
    subscription, runs `/delete_data`, or blocks the bot. Do not persist channel
    content beyond what is required for delivery/retry.
11. **RESOLVED — deployment:** The MVP uses one production environment, one bot
    identity, one SQLite database on a persistent Docker disk, and one
    long-running service/container. Horizontal replicas are unsupported.
    Hosting provider and region remain operator deployment choices.
12. **RESOLVED — backup boundary:** Automated encrypted off-server backups,
    retention automation, restore rehearsals, and RPO/RTO guarantees are Future
    work under NFR-18. The MVP documents only a manual consistent SQLite
    snapshot procedure. Without an off-server backup, loss of the VPS disk
    loses service data and the deployment is not fully production-safe.
13. **NOTE — password/session/link-expiry NFRs:** End users authenticate through
    Telegram updates, so password rules, browser sessions, and emailed link
    expiry do not apply. MTProto service-session protection does apply if that
    adapter is selected.
14. **RESOLVED — product limits:** MVP limits are 20 active subscriptions per
    user, 20 distinct terms per subscription, and 100 Unicode characters per
    term.

## Acceptance anchors from customer examples

| Scenario | Terms | Post summary | Expected |
|---|---|---|---|
| A-1 | війна, росія, напад, планується, обстріл | Росія планує черговий обстріл України… | Match, assuming signed-off word-form normalization and 60% threshold. |
| A-2 | війна, росія, напад, планується, обстріл | …підтримка у війні з Росією… санкції проти Росії | No match; only two of five normalized concepts are present. |
