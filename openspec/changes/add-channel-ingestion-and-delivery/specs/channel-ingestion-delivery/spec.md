# Channel Ingestion and Delivery Delta

## ADDED Requirements

### Requirement: Canonicalize an ingested source post before matching

The ingestion coordinator SHALL derive exactly one canonical source-post identity before invoking matching (FR-11). For a single post this is its canonical channel and message ID; for an album it is the caption-bearing item or, when none has a caption, the lowest message ID. Only active subscriptions on that channel with activation watermark strictly below the canonical message ID SHALL be evaluated. Edits, unsupported content, and pre-activation posts SHALL produce no matcher or delivery work.

#### Scenario: Select one captioned album item

- **GIVEN** multiple updates share one channel and grouped-media ID
- **AND** one item contains a supported caption
- **WHEN** the group is canonicalized
- **THEN** the caption item supplies content, source identity, delivery identity, and exact-link message ID
- **AND** matching is invoked at most once per eligible subscription

#### Scenario: Enforce channel and activation fences

- **GIVEN** active subscriptions on the source channel and another channel
- **WHEN** a canonical post is processed
- **THEN** only source-channel subscriptions whose watermark is lower than the message ID are evaluated
- **AND** no other subscription terms are read or invoked

### Requirement: Render only a resolvable exact-post notification

The delivery path SHALL re-resolve and validate the current public username and SHALL render `https://t.me/<username>/<canonical-message-id>` without guessing (FR-19). It SHALL preserve the complete exact link and source while deterministically escaping and Unicode-safely truncating only text/caption. Missing/invalid usernames SHALL produce `EXACT_LINK_UNAVAILABLE`; deleted or unreadable channels SHALL produce `CHANNEL_UNAVAILABLE`, inactivate affected subscriptions, and send nothing.

#### Scenario: Preserve exact link under truncation

- **GIVEN** supported content exceeds the Bot API message limit
- **WHEN** a notification is rendered
- **THEN** only content is truncated at a Unicode-safe boundary
- **AND** source and the complete exact post link remain present

#### Scenario: Reject an unavailable username

- **GIVEN** current channel identity has no valid public username
- **WHEN** notification preparation runs
- **THEN** no stale, guessed, or channel-only link is sent
- **AND** affected subscriptions become inactive as `EXACT_LINK_UNAVAILABLE`

### Requirement: Serialize sends with deduplication and deletion

SQLite SHALL atomically claim at most one delivery workflow for each subscription and canonical source post and SHALL preserve its lifetime deduplication identity across restart (FR-21). A finite sending lease SHALL be granted only for an active subscription without delete intent. Delete intent SHALL block every later lease and deletion SHALL commit only after an existing lease reaches success, explicit failure, or terminal `AMBIGUOUS_SEND_OUTCOME`.

#### Scenario: Survive duplicate updates and restart

- **GIVEN** one workflow completed for a subscription and source post
- **WHEN** duplicate handlers or a restarted process claim the same identity
- **THEN** every later claim is denied
- **AND** another subscription remains independently eligible

#### Scenario: Deletion wins before send

- **GIVEN** a pending workflow has no sending lease
- **WHEN** delete intent commits
- **THEN** every later lease request fails and no Bot API call begins
- **AND** the pending payload is cancelled and removed

### Requirement: Retry only provable non-delivery

Only explicit transient Telegram rejections or local failures known to occur before bytes were sent SHALL retry within the finite attempt bound (FR-22). `retry_after` SHALL be honored when longer than exponential backoff. Explicit permanent rejection SHALL be terminal. A timeout, reset, or other outcome after sending may have begun SHALL terminalize as `AMBIGUOUS_SEND_OUTCOME`, remove pending payload, and never retry.

#### Scenario: Schedule an explicit transient rejection

- **GIVEN** Telegram explicitly reports non-delivery with a transient status and retry_after
- **WHEN** attempts remain
- **THEN** one retry is scheduled using the same delivery identity no earlier than both delays

#### Scenario: Terminalize an ambiguous outcome

- **GIVEN** transport fails after sending may have begun
- **WHEN** the outcome is classified
- **THEN** it becomes terminal `AMBIGUOUS_SEND_OUTCOME`
- **AND** no retry is scheduled and pending protected content is removed

### Requirement: Suppress non-matching posts before durable delivery

When the deterministic matcher returns non-matching, the coordinator SHALL create no delivery claim, payload, retry, or Bot API call (FR-20).

#### Scenario: Non-match creates no workflow

- **GIVEN** an eligible supported post is classified below threshold
- **WHEN** ingestion handles the decision
- **THEN** no notification is sent
- **AND** no completed or pending delivery record is created

