# Deterministic Matching Specification

## Purpose

This capability converts configured search terms and Telegram post text into a deterministic, testable match decision. It covers FR-12 through FR-18 and the matching-specific portions of NFR-2, NFR-5, NFR-6, NFR-7, NFR-15, and NFR-16. It intentionally provides lexical word-form matching only; semantic similarity, synonyms, transliteration, fuzzy spelling, and all AI-based processing are outside the MVP.

## Requirements

### Requirement: Unicode normalization and tokenization

The system SHALL apply the same canonicalization pipeline to every configured item and supported post text before comparison (FR-12): JavaScript `String.prototype.normalize("NFKC")`; locale-independent JavaScript `String.prototype.toLowerCase()`; replacement of U+2019 RIGHT SINGLE QUOTATION MARK with U+0027 APOSTROPHE; then tokenization into maximal sequences matching `\p{L}+(?:'\p{L}+)*|\p{N}+`. All other code points delimit tokens. The deployed Node.js 22 major/minor and container image SHALL be pinned so the ECMAScript/Unicode behavior cannot drift between builds. Matching SHALL compare whole token canonical keys and SHALL NOT use substring matching.

#### Scenario: Case and compatibility forms normalize identically

- **GIVEN** a configured term `РОСІЯ` and post text containing `Росія`
- **WHEN** the term and post are normalized and tokenized
- **THEN** both produce the same token `росія`
- **AND** changing the process locale does not change the result

#### Scenario: Canonically different Unicode input normalizes identically

- **GIVEN** one input containing a precomposed letter and another containing its canonically equivalent decomposed sequence
- **WHEN** both inputs are normalized
- **THEN** their corresponding tokens are identical

#### Scenario: Substrings do not count as token occurrences

- **GIVEN** a configured term `рос`
- **AND** post text containing only the token `росія`
- **WHEN** the post is evaluated
- **THEN** `рос` is not counted as occurring in the post

#### Scenario: Punctuation delimits tokens while apostrophes remain internal

- **GIVEN** post text `Обстріл, Києва. об'єкт` using U+0027 and a configured equivalent using U+2019
- **WHEN** the text is normalized and tokenized
- **THEN** its tokens are `обстріл`, `києва`, and `об'єкт`
- **AND** the two apostrophe forms compare identically

#### Scenario: Text with no tokens cannot satisfy a term

- **GIVEN** supported post text containing punctuation or emoji but no Unicode letters or numbers
- **WHEN** it is normalized and tokenized
- **THEN** its token sequence is empty
- **AND** no configured term is counted as present

### Requirement: Deterministic Ukrainian, Russian, and English word-form normalization

The system SHALL implement an in-repository suffix-rule stemmer identified as `suffix-v1`; it SHALL NOT use an unnamed external stemmer, statistical model, or package-defined algorithm (FR-13). The checked-in source SHALL contain immutable, reviewable Ukrainian, Russian, and English rule tables and a versioned acceptance corpus. Each table SHALL be ordered by descending suffix length with source order as the tie-breaker. Stemming SHALL select at most the first matching suffix, apply its literal replacement once, and apply no rule when the resulting stem would contain fewer than three Unicode letters. `suffix-v1` SHALL include at minimum Ukrainian `ується → у` and `ує → у`, Russian `уют → ""` and `и → ""`, and English `ed → ""` and `s → ""`; changing, adding, removing, or reordering rules requires a new stemmer version and updated corpus expectations.

Routing SHALL be deterministic and conservative. A Latin-only letter token SHALL use the `en:suffix-v1` namespace. A Cyrillic-only token containing at least one of `і`, `ї`, `є`, or `ґ` and none of `ы`, `э`, `ъ`, or `ё` SHALL use `uk:suffix-v1`. A Cyrillic-only token containing at least one of `ы`, `э`, `ъ`, or `ё` and none of `і`, `ї`, `є`, or `ґ` SHALL use `ru:suffix-v1`. A Cyrillic token with no discriminator, with discriminators from both sets, or mixed with another script SHALL be ambiguous and use only the `exact` namespace. Numbers and unsupported scripts SHALL also use only `exact`. A routed token's canonical key SHALL be its language namespace plus its stem; an exact-only token's key SHALL be `exact:` plus the normalized token. Two tokens SHALL match only when their complete canonical keys are equal; stem text SHALL never match across namespaces.

The checked-in `suffix-v1` acceptance corpus SHALL include input token, expected route, expected canonical key, and equivalence-group ID. At minimum it SHALL prove `планується` and `планує` both route to Ukrainian and produce `uk:suffix-v1:плану`, `атаки` and `атакуют` remain exact-only because they have no language discriminator, and `attacks` and `attacked` produce `en:suffix-v1:attack`. The same corpus SHALL include non-equivalence and minimum-stem-length cases.

#### Scenario: Ukrainian inflected forms match

- **GIVEN** the configured Ukrainian token `планується`
- **AND** post text containing the whole token `планує`
- **WHEN** both tokens are processed by `suffix-v1`
- **THEN** both produce the canonical key `uk:suffix-v1:плану`
- **AND** the configured token is counted as present

#### Scenario: Unambiguously Russian inflected forms use the Russian namespace

- **GIVEN** two Cyrillic whole tokens in the maintained corpus that both contain a Russian discriminator and no Ukrainian discriminator
- **WHEN** both are routed and processed by `suffix-v1`
- **THEN** both use `ru:suffix-v1`
- **AND** they match only when their complete canonical keys are equal

#### Scenario: English inflected forms match

- **GIVEN** configured token `attacks`
- **AND** post text containing the whole token `attacked`
- **WHEN** both are processed by `suffix-v1`
- **THEN** both produce the canonical key `en:suffix-v1:attack` and match

#### Scenario: Ambiguous Cyrillic is exact-only

- **GIVEN** token `атаки` or `атакуют`, containing neither a Ukrainian nor Russian discriminator
- **WHEN** the token is routed
- **THEN** it receives an `exact:` canonical key without suffix stemming
- **AND** `атаки` and `атакуют` do not match one another

#### Scenario: Different stemmer namespaces do not cross-match

- **GIVEN** two non-identical tokens whose stems are textually equal only when produced by different language stemmers
- **WHEN** the tokens are compared
- **THEN** they do not match by stem

#### Scenario: Unsupported-script words require exact normalized tokens

- **GIVEN** a configured letter token in a script other than Latin or Cyrillic
- **AND** a non-identical post token from that script
- **WHEN** the tokens are compared
- **THEN** they do not match by word form

### Requirement: Exact term and ordered phrase occurrence

A comma-delimited item containing one canonical token key SHALL occur when an equal complete post-token key exists. An item containing multiple canonical token keys SHALL be one phrase and SHALL occur only when equal complete keys, including their namespaces, appear contiguously and in the configured order. Punctuation may separate source tokens because it is removed during tokenization, but extra intervening word or number tokens SHALL break phrase occurrence. Empty comma-delimited items SHALL be discarded. Semantic equivalents, synonyms, reordered words, cross-namespace stem text, and non-contiguous words SHALL NOT constitute an occurrence.

#### Scenario: Ordered phrase occurs contiguously

- **GIVEN** configured phrase `черговий обстріл`
- **AND** post text `Росія планує черговий обстріл України`
- **WHEN** phrase occurrence is evaluated
- **THEN** the phrase is counted as present once

#### Scenario: Reordered phrase does not occur

- **GIVEN** configured phrase `черговий обстріл`
- **AND** post text containing `обстріл черговий`
- **WHEN** phrase occurrence is evaluated
- **THEN** the phrase is not counted as present

#### Scenario: Intervening token breaks phrase occurrence

- **GIVEN** configured phrase `черговий обстріл`
- **AND** post text containing `черговий масований обстріл`
- **WHEN** phrase occurrence is evaluated
- **THEN** the phrase is not counted as present

#### Scenario: Empty configured items have no matching effect

- **GIVEN** configured input `війна, , росія,`
- **WHEN** configured items are prepared for matching
- **THEN** only `війна` and `росія` remain as terms

### Requirement: Distinct-term threshold

Setup and runtime matching SHALL call the identical full canonicalization pipeline defined above; setup SHALL persist each item's ordered sequence of complete canonical token keys. Two configured items SHALL be duplicates if and only if those persisted sequences are byte-for-byte equal. The system SHALL deduplicate by that identity before calculating `required = ceil(0.60 × distinctTermCount)`, and SHALL classify a post as matching when `matchedDistinctTermCount >= required` (FR-14). The denominator, occurrence checks, and numerator SHALL therefore use the same canonical representation. The system SHALL reject a subscription with zero non-empty distinct canonical items rather than evaluate a zero-term threshold.

#### Scenario: Five terms require three occurrences

- **GIVEN** five distinct normalized configured terms
- **WHEN** the required count is calculated
- **THEN** the required count is `ceil(0.60 × 5) = 3`

#### Scenario: Threshold rounds upward

- **GIVEN** two distinct normalized configured terms
- **WHEN** the required count is calculated
- **THEN** the required count is `ceil(0.60 × 2) = 2`

#### Scenario: Exact threshold is a match

- **GIVEN** five distinct configured terms and a post containing exactly three of them
- **WHEN** the post is evaluated
- **THEN** the post is classified as matching

#### Scenario: Word-form-equivalent configured items are deduplicated

- **GIVEN** two configured items whose full canonicalization produces the same ordered complete-key sequence
- **WHEN** the distinct configured terms are prepared
- **THEN** they contribute one distinct term to both numerator and denominator

#### Scenario: No valid terms is rejected

- **GIVEN** configured input containing only empty comma-delimited items or delimiters
- **WHEN** matching configuration is prepared
- **THEN** configuration fails validation
- **AND** no post is classified from that configuration

### Requirement: Below-threshold posts do not match

The system SHALL classify a post as non-matching whenever `matchedDistinctTermCount < ceil(0.60 × distinctTermCount)` (FR-15).

#### Scenario: Customer negative example does not match

- **GIVEN** configured terms `війна, росія, напад, планується, обстріл`
- **AND** post text `Президент України відвідав країни Балтії, заручився підтримкою у війні з Росією. Проти Росії ввели жорсткіші санкції.`
- **WHEN** the post is evaluated
- **THEN** only the distinct concepts `війна` and `росія` are counted
- **AND** two is below the required count of three
- **AND** the post is classified as non-matching

#### Scenario: One below a rounded threshold does not match

- **GIVEN** four distinct configured terms, for which three are required
- **AND** a post containing exactly two of them
- **WHEN** the post is evaluated
- **THEN** the post is classified as non-matching

### Requirement: Each configured term counts at most once

The system SHALL count each distinct configured item at most once per post regardless of the number of exact-token, stem-equivalent, or phrase occurrences (FR-16).

#### Scenario: Repeated word contributes one match

- **GIVEN** a configured term `росія`
- **AND** a post containing `Росія` three times
- **WHEN** matched distinct terms are counted
- **THEN** `росія` contributes exactly one to `matchedDistinctTermCount`

#### Scenario: Repeated phrase contributes one match

- **GIVEN** a configured multi-token phrase that occurs twice in a post
- **WHEN** matched distinct terms are counted
- **THEN** the phrase contributes exactly one to `matchedDistinctTermCount`

### Requirement: Customer positive example matches

The supplied positive acceptance example SHALL be protected by an automated correctness test as part of NFR-6.

#### Scenario: Three of five concepts match through case folding and stemming

- **GIVEN** configured terms `війна, росія, напад, планується, обстріл`
- **AND** post text `Росія планує черговий обстріл України, Києва. Вони давно це планували. При обяві тривоги ходіть в укриття.`
- **WHEN** the post is evaluated
- **THEN** `росія`, `планується` through its Ukrainian stem equivalence with `планує`, and `обстріл` are counted as present
- **AND** at least three of five distinct terms are present
- **AND** the post is classified as matching

### Requirement: Subscription isolation

The system SHALL evaluate a received post only against active subscriptions whose canonical channel identity equals the source channel identity and SHALL use only each selected subscription's own configured terms (FR-17). A match result for one subscription SHALL NOT mutate, reuse, or expose another subscription's terms or result. Automated tests SHALL prove cross-user and cross-channel isolation in accordance with NFR-2.

#### Scenario: Same channel subscriptions use their own terms

- **GIVEN** two active subscriptions for the same channel with different configured terms
- **AND** a post from that channel
- **WHEN** the post is evaluated
- **THEN** each subscription receives an independent match decision based only on its own terms

#### Scenario: Different channel subscription is not evaluated

- **GIVEN** an active subscription for channel A
- **AND** a post received from channel B
- **WHEN** candidate subscriptions are selected
- **THEN** the channel A subscription is not evaluated or matched

#### Scenario: One user cannot receive another user's result

- **GIVEN** two users with independent subscriptions
- **WHEN** a post matches only the first user's subscription
- **THEN** no matching result is associated with the second user

### Requirement: Matching path contains no AI processing

Ingestion and matching SHALL use only the specified Unicode tables, tokenization, deterministic stemmers, phrase comparison, and arithmetic threshold (FR-18). They SHALL NOT call or depend on a machine-learning model, generative AI API, embedding/vector service, semantic classifier, or AI inference endpoint. A release audit SHALL inspect runtime dependencies and configuration and find none of those components in the ingestion or matching path (NFR-16).

#### Scenario: Runtime audit finds only deterministic matching components

- **GIVEN** the production runtime dependency graph and configuration
- **WHEN** the AI-prohibition audit is run
- **THEN** no AI model SDK, embedding API, vector service, AI inference endpoint, or AI-based classifier is reachable from ingestion or matching

#### Scenario: Lexically absent synonym does not match

- **GIVEN** a configured term and a post containing only a synonym with no exact-token or same-language stem equivalence
- **WHEN** the post is evaluated
- **THEN** the term is not counted as present

### Requirement: Matching privacy, correctness, and maintainability

Matching logs SHALL omit post bodies and configured search terms (NFR-5). Automated tests SHALL cover the supplied positive and negative examples, case differences, canonically equivalent Unicode, threshold boundaries, duplicate configured terms, repeated post terms, ordered phrases, and unsupported scripts (NFR-6). The matching implementation SHALL compile under strict TypeScript and pass the repository lint, unit/integration, coverage, and requirements-traceability gates (NFR-15).

#### Scenario: Matching log omits sensitive text

- **GIVEN** a completed or failed match evaluation
- **WHEN** application logs are inspected
- **THEN** they contain neither the post body nor configured search terms

#### Scenario: Required correctness corpus passes

- **GIVEN** the automated matching test suite
- **WHEN** it is run in a clean environment
- **THEN** it covers every case listed in NFR-6 that belongs to matching
- **AND** all expected match and non-match outcomes pass

#### Scenario: Quality gates pass

- **GIVEN** the matching implementation and tests
- **WHEN** strict TypeScript compilation, lint, unit/integration, coverage, and traceability checks run
- **THEN** all checks pass without suppressing errors for the matching capability

#### Scenario: Configured-item length uses grapheme clusters

- **GIVEN** setup validates the separate MVP limit of 100 characters per configured comma-delimited item
- **WHEN** item length is measured before matching canonicalization
- **THEN** length is the number of Unicode extended grapheme clusters reported by `Intl.Segmenter` under the pinned Node.js runtime
- **AND** combining sequences and emoji sequences are not counted as multiple user-perceived characters

### Requirement: Matching performance

On the documented reference development hardware, matching one received post against 10,000 active subscriptions selected for that source channel SHALL complete within one second at p95 in a repeatable benchmark (NFR-7). The benchmark SHALL state the hardware, dataset composition, warm-up, iteration count, timing boundary, and p95 calculation so the result can be reproduced.

#### Scenario: Ten-thousand-subscription benchmark meets p95 target

- **GIVEN** 10,000 active subscriptions for one channel using a documented representative mix of one-token and multi-token terms
- **AND** the documented reference hardware and benchmark procedure
- **WHEN** the benchmark completes after its specified warm-up and iterations
- **THEN** the measured p95 time from candidate subscriptions being available through all match decisions is less than or equal to one second

## Explicit Exclusions

Historical-post matching, edited-post re-evaluation, OCR, speech recognition, image or video analysis, semantic similarity, synonyms, translation, transliteration, fuzzy spelling, user-selectable thresholds, and AI/ML matching are intentionally unsupported in MVP. Notification formatting, delivery, retry, and delivery deduplication are specified by other capabilities and are not part of this capability.
