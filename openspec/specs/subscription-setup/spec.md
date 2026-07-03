# Subscription Setup Specification

## Purpose

This capability lets an authenticated Telegram user create an independent monitoring subscription for a readable public channel and a deterministic list of search terms. It validates the channel and terms before activation, persists the resulting subscription, and returns localized, actionable outcomes without exposing internal details.

## Requirements

### Requirement: Own the setup entry points and pending interaction

This capability SHALL own the `/start`, `/add`, channel-reference, term-entry,
and activation interaction state for subscription setup (FR-1, FR-6 through
FR-10, FR-28). `/start` SHALL show localized help and the user's current
subscription status and SHALL NOT create, restart, or advance a pending setup.
`/add` SHALL discard any existing pending setup for that user and begin a fresh
channel-and-terms setup without changing a persisted subscription. There SHALL
be at most one versioned pending setup per verified Telegram user. Processing
of updates for the same user SHALL be serialized; every transition SHALL
compare and atomically advance the pending version so a stale or concurrent
update cannot overwrite a newer transition or activate twice. A pending setup
SHALL expire 30 minutes after its most recent accepted setup interaction; input
for an absent or expired setup SHALL not be treated as setup data and SHALL
return localized guidance to use `/add`.

#### Scenario: Start shows help without beginning setup

- **GIVEN** a verified user has any number of persisted subscriptions and no pending setup
- **WHEN** the user sends `/start` in the private chat
- **THEN** the system shows localized help and the user's current active and inactive subscription counts
- **AND** it does not create a pending setup or modify a subscription

#### Scenario: Add begins a fresh setup

- **GIVEN** a verified user has persisted subscriptions and may have a pending setup
- **WHEN** the user sends `/add` in the private chat
- **THEN** the system atomically replaces that user's pending setup with a new version at the channel-reference step
- **AND** it does not modify any persisted subscription

#### Scenario: Simultaneous updates are serialized

- **GIVEN** two verified private-chat updates for the same user are handled concurrently
- **WHEN** both attempt to advance the same pending version
- **THEN** the system applies them in Telegram update order under a per-user serialization boundary
- **AND** each transition atomically compares and advances the pending version
- **AND** no input is applied to two steps and no subscription is activated twice

#### Scenario: Pending setup expires

- **GIVEN** a user's pending setup has received no accepted setup interaction for 30 minutes
- **WHEN** the user submits channel or term text
- **THEN** the system deletes or invalidates that pending version
- **AND** it does not interpret the text as setup data
- **AND** it tells the user in the selected locale to send `/add` to begin again

### Requirement: Persist locale for asynchronous outcomes

The system SHALL, on every verified private-chat update and before dispatching
the command or setup input, derive the supported locale from the update's
`language_code` using the English/Ukrainian mapping and English fallback and
persist it as that user's last supported locale (FR-2, FR-4, NFR-12).
Synchronous replies SHALL use the locale derived from that update.
Asynchronous setup outcomes and later notifications that have no usable
`language_code` SHALL use the persisted last supported locale. Locale
persistence SHALL be serialized with other updates for that user.

#### Scenario: Latest verified locale is retained

- **GIVEN** a verified user previously interacted in English
- **WHEN** the next verified private-chat update has `language_code` `uk`
- **THEN** the system persists Ukrainian as the user's last supported locale before handling the update
- **AND** the synchronous response uses the Ukrainian catalog

#### Scenario: Asynchronous outcome uses retained locale

- **GIVEN** a validation operation completes after the initiating update has been handled
- **AND** the user's last supported locale is Ukrainian
- **WHEN** the system sends the asynchronous outcome without a newer usable language code
- **THEN** it uses the Ukrainian catalog

#### Scenario: Unsupported locale persists English fallback

- **GIVEN** a verified private-chat update has an absent or unsupported `language_code`
- **WHEN** the update is accepted
- **THEN** the system persists English as the user's last supported locale
- **AND** subsequent asynchronous outcomes use English unless a later verified update selects another supported locale

### Requirement: Accept a public channel reference

The system SHALL accept a public Telegram channel reference in either `@username` form or a supported `t.me` channel-link form (FR-6). It SHALL normalize both forms to one canonical public-channel identity before further validation. Private, paid, invite-only, and otherwise restricted channels are intentionally unsupported in MVP (TC-9).

#### Scenario: Accept an at-username reference

- **GIVEN** a verified private-chat update from a Telegram user
- **WHEN** the user submits a syntactically valid public channel reference in `@username` form
- **THEN** the system normalizes the reference and proceeds to channel readability validation

#### Scenario: Accept a t.me reference

- **GIVEN** a verified private-chat update from a Telegram user
- **WHEN** the user submits a syntactically valid supported `t.me` public channel link
- **THEN** the system normalizes the link to the same canonical channel identity as the corresponding `@username` reference and proceeds to channel readability validation

#### Scenario: Reject an invalid channel reference

- **GIVEN** a user is at the channel-reference setup step
- **WHEN** the user submits text that is neither a valid `@username` nor a supported `t.me` public channel link
- **THEN** the system does not create or activate a subscription
- **AND** it identifies the channel field as invalid and tells the user to provide an `@username` or public `t.me` channel link

#### Scenario: Reject a restricted channel reference

- **GIVEN** a user submits a private, paid, invite-only, or otherwise restricted channel reference
- **WHEN** the system validates the reference
- **THEN** the system does not create or activate a subscription
- **AND** it tells the user that MVP supports only readable public channels

### Requirement: Verify MTProto readability and direct-link support

Before activation, the system SHALL use the configured dedicated MTProto service account to resolve and read the submitted public channel (FR-7, TC-5, TC-6). It SHALL also verify that posts from the resolved channel can be represented by a direct public link to the exact triggering post, because channels without such links cannot satisfy MVP delivery requirements. End users SHALL NOT be asked for Telegram account credentials.
The adapter SHALL return exactly one stable result code from
`CHANNEL_VALID`, `CHANNEL_REFERENCE_INVALID`, `CHANNEL_NOT_FOUND`,
`CHANNEL_RESTRICTED`, `CHANNEL_UNREADABLE`, `EXACT_LINK_UNAVAILABLE`,
`TELEGRAM_TEMPORARY_FAILURE`, or `TELEGRAM_FLOOD_LIMITED`; setup SHALL map each
code deterministically to a localized field-specific recovery message. Raw
MTProto errors SHALL never be used as user-facing branching values.

#### Scenario: Validate a readable public channel

- **GIVEN** a syntactically valid public channel reference
- **AND** the dedicated MTProto service account can resolve and read that channel
- **AND** the channel supports direct public links to exact posts
- **WHEN** channel validation completes
- **THEN** the system records the canonical Telegram channel identity and permits the user to continue to term setup

#### Scenario: Reject a channel the adapter cannot read

- **GIVEN** a syntactically valid channel reference
- **WHEN** the configured MTProto adapter cannot resolve or read the channel
- **THEN** the system does not activate a subscription
- **AND** it identifies the channel validation failure and tells the user to check that the channel is public and the reference is correct
- **AND** it does not expose MTProto credentials, session data, or an internal exception

#### Scenario: Reject a channel without exact-post links

- **GIVEN** the configured MTProto adapter can resolve a submitted channel
- **WHEN** the channel cannot provide a direct public link to an exact channel post
- **THEN** the system does not activate a subscription
- **AND** it tells the user that this channel cannot be monitored because exact-post links are unavailable

#### Scenario: Handle a temporary Telegram validation failure

- **GIVEN** a syntactically valid public channel reference
- **WHEN** Telegram temporarily prevents the readability check or returns a flood-limit response
- **THEN** the system uses bounded retries with exponential backoff and respects any retry-after value (NFR-11)
- **AND** if validation still cannot complete, it leaves the subscription inactive and gives the user an actionable retry message without claiming success

#### Scenario: Map validation outcomes deterministically

- **GIVEN** the MTProto adapter completes channel validation
- **WHEN** it returns any supported stable result code
- **THEN** setup maps that code to the same documented localized outcome on every attempt
- **AND** an unknown or malformed adapter result is handled as `TELEGRAM_TEMPORARY_FAILURE`
- **AND** no raw Telegram error text is exposed to the user

### Requirement: Accept and normalize search terms

The system SHALL accept a comma-separated list containing at least one non-empty search term for the validated channel (FR-8). For each item it SHALL run the complete canonicalization pipeline owned by the deterministic-matching capability: NFKC, locale-independent lowercase, U+2019-to-ASCII-apostrophe replacement, and matcher tokenization. It SHALL trim surrounding delimiters, discard items that produce no matcher tokens, and collapse items with identical resulting canonical token sequences. Setup and matching SHALL use the same shared implementation, not parallel approximations. A subscription SHALL contain no more than 20 distinct canonical terms, and each trimmed input term SHALL contain no more than 100 Unicode grapheme clusters as counted by the pinned runtime's documented grapheme segmenter.

#### Scenario: Accept valid terms

- **GIVEN** a user has submitted a validated channel
- **WHEN** the user submits `війна, росія, обстріл`
- **THEN** the system stores the three non-empty terms in their input order for the pending subscription

#### Scenario: Discard empty and duplicate items

- **GIVEN** a user has submitted a validated channel
- **WHEN** the user submits a comma-separated list containing blank items and terms that differ only by supported case or Unicode normalization
- **THEN** the system discards blank items and retains one value for each distinct normalized term
- **AND** it uses the resulting distinct-term count for limit validation

#### Scenario: Reject a list with no non-empty terms

- **GIVEN** a user has submitted a validated channel
- **WHEN** the user submits only commas and whitespace
- **THEN** the system does not create or activate a subscription
- **AND** it identifies the terms field and tells the user to provide at least one non-empty term

#### Scenario: Reject too many terms

- **GIVEN** a user has submitted a validated channel
- **WHEN** normalization produces more than 20 distinct terms
- **THEN** the system does not create or activate a subscription
- **AND** it tells the user to reduce the list to 20 distinct terms or fewer

#### Scenario: Reject an oversized term

- **GIVEN** a user has submitted a validated channel
- **WHEN** any non-empty term contains more than 100 Unicode grapheme clusters after surrounding whitespace is trimmed
- **THEN** the system does not create or activate a subscription
- **AND** it identifies the offending terms field and tells the user that each term may contain at most 100 user-perceived characters

#### Scenario: Setup canonicalization equals matcher canonicalization

- **GIVEN** terms contain compatibility characters, case differences, U+2019 apostrophes, punctuation, or combining sequences
- **WHEN** setup validates and deduplicates those terms
- **THEN** their canonical token sequences are byte-for-byte equal to those produced by the matching capability
- **AND** limits and duplicate detection use those canonical results

### Requirement: Persist an isolated subscription

After all setup validation succeeds, the system SHALL atomically persist the verified Telegram user identity, canonical channel identity and public reference, configured distinct terms, and activation state as one independent subscription (FR-9, NFR-1). A user SHALL have at most 20 active subscriptions. Subscription access SHALL always be scoped to the verified Telegram user ID so one user cannot read or modify another user's subscription (NFR-2).
Within one user's subscriptions, the tuple of canonical channel identity and
the unordered set of distinct canonical term token sequences SHALL be unique.
Activation SHALL atomically coordinate with the shared-monitoring global
channel cap. `CHANNEL_CAP_REACHED` SHALL leave no subscription, monitoring
relationship, reference-count increment, or partially consumed pending setup
and SHALL tell the user that capacity is temporarily full and to retry later;
it SHALL not suggest changing an otherwise valid channel.

#### Scenario: Persist and activate a valid subscription

- **GIVEN** a verified Telegram user has supplied a readable link-capable public channel and a valid term list
- **AND** the user has fewer than 20 active subscriptions
- **WHEN** setup completes
- **THEN** the system atomically persists one subscription belonging to that Telegram user
- **AND** the persisted subscription contains the canonical channel, distinct configured terms, and an active state

#### Scenario: Recover active subscriptions after restart

- **GIVEN** an active subscription was committed to PostgreSQL
- **WHEN** the service restarts
- **THEN** the persisted subscription resumes without the user recreating it (NFR-10)

#### Scenario: Reject the active-subscription limit

- **GIVEN** a user already owns 20 active subscriptions
- **WHEN** that user attempts to activate another subscription
- **THEN** no additional active subscription is persisted
- **AND** the system tells the user to remove an existing subscription before adding another

#### Scenario: Reject an exact duplicate subscription

- **GIVEN** a user already owns a subscription for a canonical channel and canonical term set
- **WHEN** setup attempts to persist the same channel and term set in any input order or equivalent Unicode form
- **THEN** no additional subscription is persisted
- **AND** the system identifies the existing subscription and tells the user to use `/list`

#### Scenario: Reject the global channel cap atomically

- **GIVEN** validation succeeded for a canonical channel that is not already monitored
- **AND** the shared monitoring capability returns `CHANNEL_CAP_REACHED`
- **WHEN** activation is committed
- **THEN** no subscription or monitoring reference for that attempt is persisted
- **AND** the pending setup remains retryable at its current version until expiry
- **AND** the user receives localized capacity guidance to retry later

#### Scenario: Isolate subscriptions by Telegram user

- **GIVEN** two subscriptions belong to different verified Telegram user IDs
- **WHEN** either user interacts with subscription setup or management data
- **THEN** the system scopes all reads and mutations to that user's Telegram ID
- **AND** it never returns or changes the other user's subscription

#### Scenario: Avoid partial persistence

- **GIVEN** channel and term validation have succeeded
- **WHEN** persistence fails before the subscription transaction commits
- **THEN** the system leaves no active partial subscription
- **AND** it tells the user that setup could not be saved and can be retried

### Requirement: Report activation truthfully and locally

The system SHALL send an activation confirmation only after the complete subscription has been successfully validated and persisted as active (FR-10). Validation and persistence errors SHALL identify the failed setup field where applicable, provide a concrete recovery action, and omit internal error details (NFR-14). User-facing setup messages SHALL come from complete English and Ukrainian catalogs selected by Telegram `language_code`, with English fallback for absent or unsupported language codes (NFR-12); slash-command identifiers remain English.

#### Scenario: Confirm successful activation

- **GIVEN** channel validation, term validation, and subscription persistence all succeed
- **WHEN** the subscription becomes active
- **THEN** the system sends the user a localized confirmation that monitoring is active
- **AND** the confirmation identifies the configured public channel

#### Scenario: Do not claim success after validation failure

- **GIVEN** channel validation or term validation fails
- **WHEN** the setup attempt ends
- **THEN** the system sends no activation-success message
- **AND** it sends a localized, actionable validation error for the failed field

#### Scenario: Do not claim success after persistence failure

- **GIVEN** channel and term validation succeed
- **WHEN** persistence fails or does not commit
- **THEN** the system sends no activation-success message
- **AND** it sends a localized retry message without exposing an internal error

#### Scenario: Use Ukrainian setup messages

- **GIVEN** a verified Telegram update has a supported Ukrainian `language_code`
- **WHEN** the system sends setup guidance, validation errors, or activation confirmation
- **THEN** it selects every user-facing message from the Ukrainian catalog

#### Scenario: Fall back to English setup messages

- **GIVEN** a verified Telegram update has no `language_code` or has an unsupported language code
- **WHEN** the system sends setup guidance, validation errors, or activation confirmation
- **THEN** it selects every user-facing message from the English catalog

### Requirement: List subscriptions with stable removal choices

The system SHALL provide the English `/list` command and SHALL return only the
requesting verified user's active and inactive subscriptions (FR-27, NFR-2).
Each entry SHALL include its public channel reference, configured terms, and
activation state and SHALL expose a stable opaque removal choice bound to the
subscription's immutable ID and owning Telegram user. Reordering, adding, or
changing another subscription SHALL NOT retarget an issued choice. The choice
MAY be passed to the `/remove` flow owned by the data-lifecycle capability but
SHALL NOT itself delete data.

#### Scenario: List only the requesting user's subscriptions

- **GIVEN** users A and B each own active or inactive subscriptions
- **WHEN** user A sends `/list`
- **THEN** every returned entry belongs to user A
- **AND** no channel, terms, state, identifier, or removal choice belonging to user B is returned

#### Scenario: Stable choice survives list reordering

- **GIVEN** `/list` issued removal choices for two subscriptions
- **WHEN** another subscription is added or one entry changes activation state
- **THEN** each previously issued choice still identifies the same immutable subscription
- **AND** it never resolves by display position

#### Scenario: Empty list is actionable

- **GIVEN** the requesting user owns no subscriptions
- **WHEN** the user sends `/list`
- **THEN** the system returns a localized empty-state message
- **AND** it tells the user to send `/add` to create a subscription

### Requirement: Protect setup secrets and private content

Bot tokens, MTProto API credentials and session data, and database credentials SHALL be supplied only through secret configuration and SHALL NOT be committed or emitted in logs (NFR-3). Setup logs SHALL omit channel message bodies, search terms, credentials, and session data and SHALL minimize or redact user identifiers (NFR-5). Production encryption at rest and operator access controls for credentials and MTProto session data are deployment-gated requirements (NFR-4).

#### Scenario: Log a setup validation failure safely

- **GIVEN** setup fails during channel validation, term validation, or persistence
- **WHEN** the application records a diagnostic log
- **THEN** the log contains enough non-sensitive context to identify the failing operation
- **AND** it contains no search terms, message bodies, Telegram tokens, MTProto credentials, MTProto session data, or database credentials

#### Scenario: Load service credentials from secret configuration

- **GIVEN** the service starts with operator-supplied secret configuration
- **WHEN** it initializes Bot API, MTProto, and PostgreSQL clients
- **THEN** it obtains their credentials from secret configuration rather than source-controlled values
- **AND** it does not emit those values in startup or error logs

### Requirement: Limit MVP setup scope

Subscription setup SHALL support only public channels readable by the dedicated MTProto service account, post text and media captions, and posts first observed after successful activation. Historical backfill, edited-post re-evaluation, media download or analysis, OCR, speech recognition, image analysis, private or restricted channels, browser UI, user-selectable thresholds, and semantic or AI-based setup features are intentionally excluded from MVP (TC-7 through TC-10).

#### Scenario: Establish the monitoring time boundary

- **GIVEN** a valid subscription is persisted and activated
- **WHEN** its monitoring boundary is established
- **THEN** only posts first observed after activation are eligible for that subscription
- **AND** setup does not initiate historical backfill
