# Data Lifecycle Specification

## Purpose

This capability governs how a Telegram user removes one monitoring subscription or all data owned by that user, and how the same complete deletion occurs when Telegram reports that the user blocked the bot. It covers FR-23 through FR-26 and defines lifetime retention, ownership isolation, atomic cascade deletion, and safe repeated requests. Telegram does not report mere chat-history deletion to bots, so that action is explicitly outside the automatic-deletion boundary.

## Requirements

### Requirement: Remove one owned subscription

The system SHALL provide the English `/remove` command and let the verified Telegram user select one of that user's subscriptions for deletion (FR-23, NFR-1). Deletion SHALL use the serialized sending-lease protocol owned by the channel-ingestion-delivery capability: atomically mark the selected subscription `deleting`, thereby blocking every new sending lease, terminally cancel deliveries that have not begun sending, and wait only until the configured finite lease deadline for any existing sending lease to record a terminal outcome or become terminal `AMBIGUOUS_SEND_OUTCOME` with no retry. Only after no sending lease remains SHALL the system atomically delete the selected subscription, its rules, and all delivery identifiers while preserving the user record and every other subscription owned by that user. No Bot API send for the selected subscription SHALL start after that cascade deletion commits. All reads and mutations SHALL be scoped to the Telegram user ID from the verified update (NFR-2).

#### Scenario: Remove a selected subscription and its dependent data

- **GIVEN** a verified Telegram user owns two subscriptions
- **AND** the selected subscription has rules and delivery identifiers
- **WHEN** the user invokes `/remove` and selects that subscription
- **THEN** the system atomically marks the selected subscription `deleting` and rejects every new sending lease
- **AND** it terminally cancels deliveries that have not begun sending and boundedly waits for any existing finite sending lease to become terminal, using `AMBIGUOUS_SEND_OUTCOME` with no retry at its deadline
- **AND** only then it deletes the selected subscription, its rules, and all of its delivery identifiers in one committed cascade
- **AND** no Bot API send for that subscription starts after the cascade commits
- **AND** it preserves the user's other subscription and all data belonging to that other subscription
- **AND** it sends a localized success message identifying the removed subscription

#### Scenario: Show only the requesting user's subscriptions

- **GIVEN** subscriptions exist for two different Telegram user IDs
- **WHEN** one user invokes `/remove`
- **THEN** the selectable subscriptions contain only subscriptions owned by that verified Telegram user ID
- **AND** no subscription or terms belonging to the other user are disclosed

#### Scenario: Reject removal of another user's subscription

- **GIVEN** a removal selection references a subscription not owned by the verified Telegram user
- **WHEN** the system processes the selection
- **THEN** it deletes no subscription, rule, or delivery identifier
- **AND** it sends an actionable localized message telling the user to run `/remove` again to select an available subscription

#### Scenario: Remove when the user has no subscriptions

- **GIVEN** the verified Telegram user owns no subscriptions
- **WHEN** the user invokes `/remove`
- **THEN** the system performs no deletion
- **AND** it tells the user that there are no subscriptions to remove

#### Scenario: Repeat removal safely

- **GIVEN** a subscription and its dependent data were already deleted
- **WHEN** Telegram repeats the same removal selection or the user submits a stale selection for that subscription
- **THEN** the system treats the subscription as already absent and deletes no other data
- **AND** it sends an actionable localized message rather than exposing an internal error

#### Scenario: Roll back a failed subscription deletion

- **GIVEN** a selected owned subscription has rules and delivery identifiers
- **WHEN** any part of the final cascade deletion fails before commit
- **THEN** the cascade transaction does not commit any partial deletion
- **AND** the subscription remains safely `deleting` so no new sending lease can start while deletion is retried
- **AND** the system tells the user that removal failed and can be retried without exposing internal details

### Requirement: Delete all user data only after confirmation

The system SHALL provide the English `/delete_data` command (FR-24). Invoking the command SHALL first present an explicit confirmation and SHALL NOT delete data until that same verified Telegram user confirms. Each confirmation SHALL carry an unpredictable, single-use nonce bound to that Telegram user and SHALL expire 10 minutes after issue. Only a verified update from the bound user containing the current unexpired nonce MAY confirm or cancel that request. Confirmation SHALL execute the serialized sending-lease protocol below and then atomically and permanently delete the user's subscriptions, rules, delivery identifiers, pending interaction state, and user record from live application storage; cancellation SHALL preserve all owned data and invalidate the nonce.

#### Scenario: Request confirmation without deleting data

- **GIVEN** a verified Telegram user has a user record, subscriptions, rules, and delivery identifiers
- **WHEN** the user invokes `/delete_data`
- **THEN** the system presents localized controls that explicitly distinguish confirmation from cancellation
- **AND** the controls refer to an unpredictable single-use nonce bound to that user and expiring in 10 minutes
- **AND** it does not delete or modify any user data

#### Scenario: Confirm complete deletion

- **GIVEN** the system has presented a `/delete_data` confirmation to a verified Telegram user
- **WHEN** that same user explicitly confirms
- **THEN** the system deletes that user's subscriptions, rules, delivery identifiers, pending interaction state, and user record in one committed operation
- **AND** no application-accessible record belonging to that user remains
- **AND** the confirmation nonce is consumed and cannot be replayed
- **AND** it sends a localized completion message

#### Scenario: Cancel complete deletion

- **GIVEN** the system has presented a `/delete_data` confirmation
- **WHEN** the verified user cancels
- **THEN** the system preserves the user record and all subscriptions, rules, and delivery identifiers
- **AND** it invalidates the confirmation nonce so later replay cannot delete data
- **AND** it sends a localized cancellation message

#### Scenario: Reject an expired or replayed confirmation

- **GIVEN** a `/delete_data` confirmation nonce has expired, was cancelled, or was already consumed
- **WHEN** any verified user submits that nonce
- **THEN** the system deletes no data and does not recreate pending state
- **AND** it returns a localized actionable message instructing the requesting user to run `/delete_data` again when appropriate

#### Scenario: Reject another user's confirmation

- **GIVEN** a confirmation control was created for one Telegram user
- **WHEN** a different verified Telegram user attempts to submit that confirmation
- **THEN** the system rejects the confirmation and deletes no data for either user
- **AND** it does not disclose whether the first user's data exists

#### Scenario: Repeat complete deletion safely

- **GIVEN** all data for a Telegram user is already absent
- **WHEN** a duplicate confirmation update for that deletion is processed
- **THEN** the system treats the requested end state as already satisfied
- **AND** it does not recreate the user, fail with a raw internal error, or affect another user's data

#### Scenario: Roll back a failed complete deletion

- **GIVEN** a confirmed user deletion has begun
- **WHEN** any dependent-data or user-record deletion in the final cascade fails before commit
- **THEN** the cascade transaction commits no partial deletion
- **AND** affected subscriptions remain safely `deleting`, blocking new sending leases while deletion is retried
- **AND** the system preserves a retryable consistent state and reports a localized failure without internal details

#### Scenario: Serialize delivery with complete deletion

- **GIVEN** the user has pending or claimed notification deliveries
- **WHEN** confirmed complete deletion begins
- **THEN** it atomically marks every owned subscription `deleting`, blocks new sending leases, and terminally cancels deliveries that have not begun sending
- **AND** it waits only until each configured finite lease deadline for existing sending leases to record a terminal outcome or become terminal `AMBIGUOUS_SEND_OUTCOME` with no retry
- **AND** only after no sending lease remains does it commit the owned-data cascade
- **AND** no Bot API send for that user starts after deletion commits, as further specified by the channel-ingestion-delivery capability

### Requirement: Delete all data when a private-chat block is reported

When a verified Telegram `my_chat_member` update has `chat.type = "private"` and `new_chat_member.status = "kicked"`, the system SHALL treat it as Telegram reporting that the user blocked the bot and SHALL execute the serialized sending-lease protocol before atomically and permanently deleting that user's subscriptions, rules, delivery identifiers, pending interaction state, and user record from live application storage (FR-25). The system SHALL derive the affected Telegram user identity from `my_chat_member.chat.id`, not from `from.id` or membership-subject fields, and SHALL NOT apply this behavior to group or channel membership updates. The Bot API receiver configuration SHALL include `my_chat_member` in `allowed_updates`; replacing an existing allow-list SHALL preserve that entry.

#### Scenario: Process a reported private-chat block

- **GIVEN** a user has persisted subscriptions, rules, and delivery identifiers
- **WHEN** Telegram sends a verified `my_chat_member` update with `chat.type = "private"` and `new_chat_member.status = "kicked"`
- **THEN** the system marks all owned subscriptions `deleting`, blocks new sending leases, cancels deliveries that have not begun sending, and boundedly waits for existing finite leases to become terminal
- **AND** a lease that reaches its deadline becomes terminal `AMBIGUOUS_SEND_OUTCOME` with no retry
- **AND** only after no sending lease remains does the system delete the user's subscriptions, rules, delivery identifiers, pending interaction state, and user record in one committed cascade
- **AND** it identifies that user by `chat.id`
- **AND** no Bot API send for that user starts after deletion commits, as specified by the channel-ingestion-delivery capability
- **AND** no application-accessible record belonging to that user remains

#### Scenario: Ignore an unrelated membership update

- **GIVEN** Telegram sends a `my_chat_member` update for a group or channel, or a private-chat update whose `new_chat_member.status` is not `kicked`
- **WHEN** the system processes the update
- **THEN** it does not perform FR-25 user-data deletion

#### Scenario: Process a duplicate block update safely

- **GIVEN** a prior block update already deleted all data for the affected user
- **WHEN** Telegram delivers the same block update again
- **THEN** the system treats the deletion as already complete
- **AND** it does not recreate data, raise an unhandled error, or affect another user

#### Scenario: Accept interaction after an unblock without resurrecting data

- **GIVEN** a prior private-chat `kicked` update deleted all data for a Telegram `chat.id`
- **WHEN** Telegram later reports an unblocked status or that user sends a new verified private-chat interaction
- **THEN** the system does not restore any deleted subscription, rule, delivery identifier, or pending interaction
- **AND** normal onboarding MAY create a new minimal user record and only new subscriptions explicitly configured after the unblock

#### Scenario: Subscribe to private-chat membership updates

- **GIVEN** the service configures webhook or long-poll Bot API update delivery with an explicit `allowed_updates` list
- **WHEN** that receiver configuration is installed or replaced
- **THEN** `my_chat_member` is included so FR-25 block events are receivable

#### Scenario: Roll back a failed block-triggered deletion

- **GIVEN** a verified private-chat block update triggers deletion
- **WHEN** any part of the final cascade deletion fails before commit
- **THEN** the cascade transaction commits no partial deletion
- **AND** affected subscriptions remain safely `deleting`, blocking new sending leases while deletion is retried
- **AND** the system records a diagnosable privacy-safe failure that can be retried without logging message bodies, search terms, credentials, or unredacted identifiers (NFR-5)

#### Scenario: Do not infer deletion from missing chat history

- **GIVEN** a user deletes the private chat history without blocking the bot
- **WHEN** Telegram sends no corresponding update to the bot
- **THEN** the system does not claim to have detected that action or automatically delete server-side data
- **AND** the user can still delete all server-side data explicitly through `/delete_data`

### Requirement: Retain lifecycle data without time-based expiry

The system SHALL retain each active subscription, its rules, and its delivery identifiers for the full lifetime of that subscription without a time-to-live, scheduled age purge, or fixed retention cutoff (FR-26). Such data SHALL remain persisted across process restarts and SHALL be deleted only when its subscription is removed under FR-23 or its owning user's data is deleted under FR-24 or FR-25. Completed delivery identifiers SHALL remain available for restart-safe deduplication for that full lifetime (NFR-10).

#### Scenario: Retain old active-subscription data

- **GIVEN** an active subscription and its delivery identifiers have existed longer than any operational cleanup interval
- **WHEN** scheduled maintenance or retention processing runs
- **THEN** the system preserves the subscription, its rules, and all of its delivery identifiers
- **AND** age alone does not make a previously completed delivery eligible again

#### Scenario: Preserve lifecycle data across restart

- **GIVEN** a subscription and its delivery identifiers are persisted
- **WHEN** the service restarts
- **THEN** the subscription resumes without manual recreation
- **AND** its previously completed deliveries remain deduplicated

#### Scenario: End retention through subscription removal

- **GIVEN** an active subscription has retained rules and delivery identifiers
- **WHEN** its owner removes it under FR-23
- **THEN** retention ends for the selected subscription and its dependent data
- **AND** data for other subscriptions remains retained

#### Scenario: End retention through complete user deletion

- **GIVEN** a user has retained subscription configuration and delivery identifiers
- **WHEN** deletion completes under FR-24 or FR-25
- **THEN** retention ends for all data owned by that user
- **AND** data owned by other users remains retained

### Requirement: Make live deletion immediate and backup recovery deletion-safe

A committed deletion under FR-23, FR-24, or FR-25 SHALL make the covered data immediately unavailable from live application storage. Encrypted production backups MAY retain pre-deletion bytes only within the separately governed NFR-18 retention window of no more than seven days; they SHALL NOT be queried as live application data. Production restore SHALL complete the deletion-journal reconciliation defined by the operations capability before accepting user, ingestion, or delivery traffic, so restoring an older backup cannot resurrect data deleted under FR-24 or FR-25.

#### Scenario: Complete live deletion while an encrypted backup remains

- **GIVEN** an encrypted backup created before a complete user deletion remains inside its retention window
- **WHEN** deletion under FR-24 or FR-25 commits
- **THEN** the covered data is immediately absent from live application storage
- **AND** the backup remains inaccessible to normal application paths and expires no later than seven days under the operations retention policy

#### Scenario: Prevent resurrection during restore

- **GIVEN** a production backup contains data deleted later under FR-24 or FR-25
- **WHEN** operators restore that backup
- **THEN** deletion-journal reconciliation removes the restored deleted data before the service accepts any traffic
- **AND** the restored service exposes and delivers none of that deleted data, as verified by the operations capability

### Requirement: Localize lifecycle interactions and protect diagnostics

All lifecycle controls and messages SHALL use complete English and Ukrainian catalogs selected from the verified update's Telegram `language_code`, with English fallback when the language code is absent or unsupported (NFR-12, NFR-13). Slash-command identifiers SHALL remain English. Lifecycle failures SHALL provide a concrete retry or recovery action without exposing internal errors (NFR-14), and logs SHALL omit message bodies, search terms, Telegram credentials, session data, and other secrets while minimizing or redacting identifiers (NFR-5).

#### Scenario: Localize a lifecycle flow in Ukrainian

- **GIVEN** the verified Telegram user's supported language is Ukrainian
- **WHEN** the system presents removal choices, deletion confirmation, success, cancellation, or an actionable error
- **THEN** every user-facing label and explanatory message comes from the Ukrainian catalog
- **AND** `/remove` and `/delete_data` remain English command identifiers

#### Scenario: Fall back to English

- **GIVEN** the verified update has no `language_code` or an unsupported language code
- **WHEN** the system presents any lifecycle control or message
- **THEN** every user-facing label and explanatory message comes from the English catalog

#### Scenario: Log a lifecycle failure safely

- **GIVEN** a remove or complete-deletion operation fails
- **WHEN** the application records the failure
- **THEN** the user receives an actionable localized retry message without an internal exception
- **AND** the diagnostic log contains no message body, search term, Telegram token, MTProto session data, database credential, or unredacted Telegram user identifier

### Requirement: Verify lifecycle behavior before release

The lifecycle implementation SHALL compile under strict TypeScript and pass automated unit and integration tests, linting, coverage, and requirements-traceability gates before release (NFR-15). Tests SHALL cover owner-scoped selection, cross-user mutation attempts, confirmation and cancellation, atomic cascade deletion, repeated commands and Telegram updates, transaction failures, lifetime retention, restart behavior, and the boundary that chat-history deletion produces no detectable bot update.

#### Scenario: Pass lifecycle release gates

- **GIVEN** a release candidate containing data-lifecycle behavior
- **WHEN** the local release gates run
- **THEN** strict TypeScript compilation, linting, unit tests, integration tests, coverage, and traceability checks pass
- **AND** the traceability evidence maps FR-23 through FR-26 and NFR-1, NFR-2, NFR-5, NFR-10, NFR-12, NFR-13, NFR-14, and NFR-15 to passing checks

## Explicit Exclusions

Automatic deletion after a user merely clears or deletes private-chat history is intentionally unsupported because Telegram does not notify bots of that action. Automatic deletion from group or channel membership changes, time-based expiry of active subscription configuration or delivery identifiers, recovery of permanently deleted application data through bot commands, and a browser-based data-management UI are outside MVP scope. Production backup retention and restore operations remain governed separately by NFR-18 and SHALL NOT make backup contents application-accessible after live-data deletion.
