# Bot Interaction Specification

## Purpose

This capability defines the private-chat interaction shell through which a
Telegram user can access monitoring setup commands, and how the bot localizes
that conversation. It covers help, status, command routing, and recovery
guidance only; starting, resuming, advancing, and completing subscription setup
are exclusively specified by the subscription-setup capability.

## Requirements

### Requirement: Private-chat monitoring setup

The system SHALL provide a private-chat interaction shell through which a
Telegram user can invoke the subscription-setup capability and complete its
monitoring setup behavior (FR-1). `/start` SHALL display localized help and the
user's current status and SHALL direct the user to `/add`; `/start` SHALL NOT
start, resume, advance, or complete subscription setup. The MVP SHALL receive Bot API
updates through trusted long polling and SHALL NOT expose a public webhook.
For a private update, the system SHALL accept the Telegram user ID as the user
identity only when `chat.type` is `private` and `chat.id` equals `from.id`; it
SHALL reject non-private or mismatched updates. The MVP SHALL NOT require a
password or a separate end-user session (NFR-1). The system SHALL scope all
setup state and resulting interactions to that identity so one user cannot
read or modify another user's setup (NFR-2).

#### Scenario: Start command shows help without changing setup

- **GIVEN** a verified private-chat update containing `/start` from a Telegram user
- **WHEN** the system handles the update
- **THEN** it sends localized help and the user's current interaction status
- **AND** it directs the user to the English `/add` command to begin a new subscription setup
- **AND** it does not start, resume, advance, or complete any subscription setup
- **AND** it does not request a password or create a separate end-user session

#### Scenario: Setup command is routed in a private chat

- **GIVEN** an identity-verified user invokes `/add` in a private chat
- **WHEN** the interaction shell handles the command
- **THEN** it routes the command to the subscription-setup capability with that user's verified Telegram ID and resolved locale
- **AND** this capability does not define or independently perform setup-state transitions

#### Scenario: Setup command is received outside a private chat

- **GIVEN** a verified update containing a setup command originates from a group, supergroup, or channel chat
- **WHEN** the system handles the update
- **THEN** it does not start, resume, or complete a monitoring setup
- **AND** it sends no message that exposes setup data or internal error details

#### Scenario: Private update has mismatched chat and sender identities

- **GIVEN** a long-polled update reports `chat.type` as `private`
- **AND** the update's `chat.id` differs from its `from.id`
- **WHEN** the system handles the update
- **THEN** it rejects the update before reading or changing any user's setup state
- **AND** it does not use either identifier as an authenticated user identity

#### Scenario: Update is obtained from an untrusted ingress

- **GIVEN** input did not originate from the configured trusted Bot API long-polling client
- **WHEN** the input resembles a Telegram update
- **THEN** the system does not process it as an authenticated bot interaction
- **AND** the MVP exposes no public webhook endpoint that could accept it

#### Scenario: One user cannot operate another user's interaction context

- **GIVEN** user A has a private interaction context
- **AND** a verified update is received from user B
- **WHEN** user B sends a bot command or other interaction input
- **THEN** the system does not read, modify, or reveal user A's interaction context
- **AND** it interprets the input only in user B's own interaction context

### Requirement: Locale selection from Telegram language code

The system SHALL select supported user-facing text using the Telegram user's
`language_code` (FR-2). On every identity-verified private update, the system
SHALL persist the resolved supported locale for that user. Asynchronous
user-facing messages SHALL use the user's persisted locale, or English when no
persisted locale is known. The MVP SHALL provide complete English and Ukrainian
message catalogs, and automated tests SHALL reject missing translation keys
(NFR-12).

#### Scenario: Ukrainian locale is selected

- **GIVEN** a verified Telegram update whose user `language_code` is `uk`
- **WHEN** the system selects user-facing text for the interaction
- **THEN** it uses the Ukrainian message catalog

#### Scenario: English locale is selected

- **GIVEN** a verified Telegram update whose user `language_code` is `en` or begins with `en-`
- **WHEN** the system selects user-facing text for the interaction
- **THEN** it uses the English message catalog

#### Scenario: Resolved locale is persisted on a verified private update

- **GIVEN** an update satisfies the private-chat identity checks
- **AND** its `language_code` resolves to a supported locale
- **WHEN** the system handles the update
- **THEN** it persists that resolved locale as the user's current locale
- **AND** the persisted value replaces the user's previously stored locale

#### Scenario: Asynchronous message uses the persisted locale

- **GIVEN** a user has no current inbound update being processed
- **AND** the user's persisted locale is Ukrainian
- **WHEN** the system sends an asynchronous user-facing message to that user
- **THEN** it selects the message from the Ukrainian catalog

#### Scenario: Asynchronous message has no persisted locale

- **GIVEN** the system must send an asynchronous user-facing message
- **AND** no persisted locale is known for the recipient
- **WHEN** the system selects the message text
- **THEN** it uses the English message catalog

#### Scenario: Catalog completeness is checked

- **GIVEN** the canonical set of user-facing message keys used by bot interaction exists
- **WHEN** the localization catalog test runs
- **THEN** every key exists in both the English and Ukrainian catalogs
- **AND** the test fails if either catalog is missing a key

### Requirement: Stable English command tokens

The system SHALL use English for slash-command identifiers and other fixed
machine-facing command tokens in every locale (FR-3). This includes `/add` and
`/list`, whose behaviors are owned by their subscription-management
requirements rather than this capability. Bot interactions SHALL use stable
plain-text Bot API messages and inline keyboards, and the MVP SHALL NOT depend
on client-version-specific behavior or require a browser UI (NFR-13).

#### Scenario: Commands remain English in Ukrainian interaction

- **GIVEN** the selected user-facing locale is Ukrainian
- **WHEN** the system displays or handles a slash command or fixed command token
- **THEN** the command identifier remains the defined English token
- **AND** the explanatory text around it is selected from the Ukrainian catalog

#### Scenario: Localized slash-command alias is not treated as a command

- **GIVEN** a user sends a translated or otherwise unregistered slash-command identifier
- **WHEN** the system handles the update
- **THEN** it does not execute an English command under that alias
- **AND** it provides localized guidance listing the applicable English command token

#### Scenario: Bot interaction uses stable Bot API primitives

- **GIVEN** a user performs a supported bot interaction
- **WHEN** the user performs the monitoring setup
- **THEN** all required setup interactions use plain-text Bot API messages or inline keyboards
- **AND** no interaction depends on behavior specific to a particular Telegram client version
- **AND** no setup step requires opening a product browser UI

#### Scenario: Subscription commands retain English identifiers

- **GIVEN** the selected user-facing locale is Ukrainian
- **WHEN** the bot presents entry points for adding or listing subscriptions
- **THEN** it displays the command identifiers `/add` and `/list` unchanged
- **AND** this capability delegates the commands' subscription behavior to the requirements that own those behaviors

### Requirement: English localization fallback

The system SHALL use English user-facing text when the Telegram user's
`language_code` is absent or unsupported (FR-4, NFR-12). Locale selection SHALL
not fail the interaction or expose an internal localization error.

#### Scenario: Language code is absent

- **GIVEN** a verified Telegram update has no user `language_code`
- **WHEN** the system selects user-facing text
- **THEN** it uses the English message catalog

#### Scenario: Language code is unsupported

- **GIVEN** a verified Telegram update has a `language_code` that is neither supported English nor Ukrainian
- **WHEN** the system selects user-facing text
- **THEN** it uses the English message catalog
- **AND** it persists English as the user's resolved supported locale when the update satisfies the private-chat identity checks

#### Scenario: Unsupported regional variant falls back safely

- **GIVEN** a verified Telegram update has a regional language code for which no supported catalog mapping exists
- **WHEN** the system selects user-facing text
- **THEN** it uses the English message catalog
- **AND** the interaction continues without an internal localization error being shown

### Requirement: Localized step guidance and validation recovery

For every setup step, the system SHALL provide instructions and validation
errors in the locale selected for the user (FR-5). Each validation error SHALL
identify the failed setup field, give a concrete recovery action, and omit
internal error details (NFR-14). User-facing messages and application logs SHALL
not expose Telegram tokens, MTProto session data, database credentials, or
other secrets, and logs SHALL omit message bodies and search terms (NFR-3,
NFR-5).

#### Scenario: Setup step instruction is localized

- **GIVEN** a user reaches a setup step
- **AND** the system selected a supported user-facing locale
- **WHEN** the bot requests input for that step
- **THEN** the instruction comes from the selected locale's catalog
- **AND** it identifies the input the user must provide

#### Scenario: Invalid setup input receives actionable localized guidance

- **GIVEN** a user submits input that the current setup step rejects
- **WHEN** the system reports the validation failure
- **THEN** it keeps the user at the same setup step
- **AND** the error comes from the user's selected locale catalog
- **AND** it identifies the failed field and states a concrete correction or retry action
- **AND** it does not expose a stack trace, credential, adapter response, or other internal error detail

#### Scenario: Unexpected internal failure is safe

- **GIVEN** an internal dependency fails while processing a setup step
- **WHEN** the system informs the user
- **THEN** it sends a localized generic recovery message
- **AND** it does not claim that the step or setup completed
- **AND** neither the user-facing message nor application logs contain credentials, session data, message bodies, or search terms

#### Scenario: English fallback errors remain actionable

- **GIVEN** a user's `language_code` is absent or unsupported
- **AND** the user submits invalid input for a setup step
- **WHEN** the system reports the validation failure
- **THEN** the error is in English
- **AND** it identifies the failed field and states a concrete correction or retry action

### Requirement: Interaction implementation quality

The bot-interaction implementation SHALL compile with TypeScript strict mode,
and its automated unit and integration tests, linting, and requirements
traceability gates SHALL pass before release (NFR-15).

#### Scenario: Bot-interaction release checks pass

- **GIVEN** a release candidate containing the bot-interaction capability
- **WHEN** the local release checks run
- **THEN** TypeScript strict compilation succeeds
- **AND** linting succeeds
- **AND** bot-interaction unit and integration tests succeed
- **AND** the traceability report maps FR-1 through FR-5 and NFR-1, NFR-2, NFR-3, NFR-5, NFR-12, NFR-13, NFR-14, and NFR-15 to passing evidence

## Explicit Exclusions

- Channel reference parsing and readability checks are intentionally outside this capability (FR-6 and FR-7).
- Starting, resuming, advancing, and completing subscription setup, including channel and search-term validation, persistence, and activation confirmation, are intentionally outside this capability and owned by subscription-setup (FR-6 through FR-10 and its command requirements).
- Matching, channel ingestion, notification delivery, and data lifecycle commands are intentionally outside this capability.
- The subscription behavior of `/add` and `/list` is intentionally outside this capability; this specification constrains only their English command identifiers and localized surrounding text.
- User-facing catalogs other than English and Ukrainian, localized slash-command identifiers, and a browser UI are intentionally unsupported in MVP.
- Public webhook ingestion and client-version-specific Telegram features are intentionally unsupported in MVP.
