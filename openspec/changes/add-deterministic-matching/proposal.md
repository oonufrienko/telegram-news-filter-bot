# Change: Add deterministic matching

## Why

The bot needs a reproducible lexical relevance decision before channel delivery and subscription setup can safely depend on it. The decision must support the approved Ukrainian example without AI, semantic similarity, or hidden package-defined stemming.

## What Changes

- Add one shared NFKC, case-folding, apostrophe, and Unicode-tokenization pipeline.
- Add the in-repository versioned `suffix-v1` Ukrainian, Russian, and English stemmer.
- Add exact single-term and contiguous ordered-phrase occurrence.
- Add distinct canonical-item deduplication and the fixed `ceil(60%)` threshold.
- Add channel/subscription isolation and privacy-safe deterministic results.
- Add a checked-in acceptance corpus and executable correctness/eval coverage for FR-12 through FR-18.

## Impact

- Affected spec: `deterministic-matching`
- Affected code: pure matching domain modules, immutable suffix tables/corpus, tests, and benchmark harness
- No persistence migration, Telegram adapter, notification, or setup flow is included.

