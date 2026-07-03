# Deterministic Matching Delta

## ADDED Requirements

### Requirement: Execute a versioned matching acceptance corpus

The repository SHALL contain a machine-readable `suffix-v1` acceptance corpus that is executed by automated tests and records each token's expected route, complete canonical key, and equivalence group (FR-12, FR-13, NFR-6). The corpus SHALL cover Ukrainian, Russian, English, ambiguous Cyrillic, unsupported scripts, exact numbers, cross-namespace non-equivalence, and the minimum three-letter stem safeguard. A changed rule, rule order, route, or expected key SHALL require a new version or an explicitly reviewed corpus change.

#### Scenario: Prove the approved Ukrainian equivalence

- **GIVEN** corpus entries for `планується` and `планує`
- **WHEN** the corpus is executed against `suffix-v1`
- **THEN** both route to Ukrainian
- **AND** both produce `uk:suffix-v1:плану`
- **AND** both share one equivalence group

#### Scenario: Preserve conservative ambiguous routing

- **GIVEN** corpus entries for `атаки` and `атакуют`
- **WHEN** the corpus is executed
- **THEN** each remains exact-only
- **AND** their canonical keys and equivalence groups differ

#### Scenario: Prevent over-stemming

- **GIVEN** a suffix rule would leave fewer than three Unicode letters
- **WHEN** that corpus token is canonicalized
- **THEN** the suffix is not removed
- **AND** the expected complete key retains the normalized token

### Requirement: Return auditable immutable match decisions

For every evaluated subscription, the pure matching boundary SHALL return the subscription identity, matched distinct-item count, distinct-item count, required count, and boolean decision (FR-14, FR-15, FR-16, FR-17). It SHALL NOT return or log the post body, configured-item text, another subscription's terms, or mutable shared state (NFR-2, NFR-5). The decision SHALL be reproducible from the pinned algorithm version and canonical persisted keys.

#### Scenario: Explain an exact-threshold match without protected text

- **GIVEN** five distinct items of which exactly three occur
- **WHEN** the subscription is evaluated
- **THEN** the result reports matched count three, distinct count five, required count three, and match true
- **AND** it contains no post body or configured-item text

#### Scenario: Keep subscription results isolated

- **GIVEN** two subscriptions for one channel with different prepared items
- **WHEN** one post is evaluated
- **THEN** each result is calculated independently and associated only with its own subscription and user
- **AND** neither result exposes or mutates the other's prepared items

#### Scenario: Skip a different channel

- **GIVEN** a subscription belongs to a different canonical channel identity
- **WHEN** candidates are evaluated for the received post
- **THEN** no result is produced for that subscription

