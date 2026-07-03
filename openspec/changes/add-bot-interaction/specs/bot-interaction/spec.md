# Bot Interaction Delta

## ADDED Requirements

### Requirement: Guard every interaction port with verified private identity

The interaction shell SHALL derive a user identity only from a trusted long-polled update whose chat is private and whose `chat.id` exactly equals `from.id` (FR-1, NFR-1, NFR-2). The guard SHALL run before locale persistence, status lookup, command routing, reply, or any user-state access. Group, supergroup, channel, missing-sender, mismatched, and untrusted inputs SHALL invoke no interaction port and SHALL expose no user or internal state.

#### Scenario: Accept one verified private identity

- **GIVEN** a trusted update has `chat.type` private and equal numeric `chat.id` and `from.id`
- **WHEN** the interaction handler runs
- **THEN** it uses that identifier as the sole user scope
- **AND** all invoked ports receive only that verified user's identity

#### Scenario: Reject before side effects

- **GIVEN** an update is non-private, missing a sender, mismatched, or untrusted
- **WHEN** the interaction handler runs
- **THEN** locale, status, routing, reply, and setup ports are not invoked
- **AND** neither identifier is treated as authenticated

### Requirement: Keep catalog and command contracts complete

The interaction capability SHALL define one canonical set of message keys and SHALL provide every key in both English and Ukrainian (FR-2, FR-4, FR-5, NFR-12). It SHALL define supported slash commands once as English tokens and SHALL use those exact tokens in both catalogs and routing (FR-3). A missing/extra translation key or localized command alias SHALL fail automated validation or remain unrouted.

#### Scenario: Compare catalog key sets

- **GIVEN** the English and Ukrainian catalogs
- **WHEN** catalog validation runs
- **THEN** their key sets equal the canonical key set exactly
- **AND** every fixed command reference uses its English token

#### Scenario: Reject a translated command alias

- **GIVEN** a verified Ukrainian user sends an unregistered localized slash command
- **WHEN** routing runs
- **THEN** no supported command port executes
- **AND** localized guidance lists the applicable English token

### Requirement: Persist locale before localized command handling

On every accepted private update, the shell SHALL resolve and persist the supported locale before producing localized output or delegating a command (FR-2, FR-4). Ukrainian and its regional variants SHALL resolve to `uk`; English and its regional variants SHALL resolve to `en`; absent and unsupported codes SHALL resolve to `en`. Asynchronous output SHALL use the persisted locale or English when none exists.

#### Scenario: Replace a previous locale

- **GIVEN** an accepted private update resolves to a different supported locale than the stored value
- **WHEN** handling begins
- **THEN** the new locale is persisted for the verified user before routing or reply
- **AND** output from that update uses the new locale

#### Scenario: Fall back without failing interaction

- **GIVEN** language code is absent or unsupported
- **WHEN** the accepted update is handled
- **THEN** English is persisted and used
- **AND** no localization error is exposed

### Requirement: Keep start help side-effect free

For `/start`, the shell SHALL return localized help and current interaction status, include the exact `/add` token, and SHALL NOT start, resume, advance, or complete setup (FR-1). The shell SHALL require no password or separate end-user session.

#### Scenario: Show start help only

- **GIVEN** a verified private `/start` update
- **WHEN** it is handled
- **THEN** status is read and localized help containing `/add` is sent
- **AND** setup routing and setup-state writes are not invoked

### Requirement: Render actionable safe localized errors

Validation failures SHALL identify the failed field and a concrete retry action in the resolved locale; internal failures SHALL use generic localized recovery text and SHALL not claim success (FR-5, NFR-3, NFR-5, NFR-14). Neither output nor logs SHALL contain stack traces, adapter responses, tokens, sessions, database credentials, message bodies, or configured terms.

#### Scenario: Explain a validation failure

- **GIVEN** a setup port returns a safe validation code and field
- **WHEN** the shell renders the failure
- **THEN** the selected catalog identifies the field and tells the user how to correct or retry it
- **AND** the user remains at the same delegated setup step

#### Scenario: Hide an internal failure

- **GIVEN** a dependency throws an error containing protected values
- **WHEN** the shell handles the failure
- **THEN** it emits only generic localized recovery guidance
- **AND** neither reply nor structured log contains the thrown message or protected values

