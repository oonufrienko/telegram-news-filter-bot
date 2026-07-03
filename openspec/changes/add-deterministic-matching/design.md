# Design: Deterministic matching

## Pipeline

One pure pipeline is used by setup and runtime: NFKC normalization, locale-independent lowercase, U+2019-to-ASCII apostrophe replacement, Unicode tokenization, deterministic language routing, and canonical-key generation. Comparisons use complete canonical keys only, never substrings.

`suffix-v1` is implemented from checked-in ordered suffix tables. Latin-only tokens route to English; Cyrillic tokens route only when Ukrainian or Russian discriminator letters make the language unambiguous; ambiguous Cyrillic, unsupported scripts, and numbers remain exact-only. At most one suffix is replaced, and no replacement may leave fewer than three Unicode letters.

## Terms and decisions

Comma-delimited input becomes distinct canonical items. A one-key item is a term; a multi-key item is a phrase that requires contiguous ordered keys. Empty items are discarded and zero remaining terms is invalid. Duplicate canonical sequences count once. Required matches are always `ceil(0.60 * distinctItems)`; each item contributes at most one regardless of repeated occurrences.

Evaluation is immutable and per subscription. Candidate selection first requires exact canonical channel identity; every selected subscription is evaluated with only its own prepared terms. Results carry subscription/user identity and counts, never another subscription's terms.

## Verification

The versioned JSON corpus is the reviewable contract for suffix routing, canonical keys, equivalence groups, and minimum-stem safeguards. Unit tests cover the customer examples and every matching edge. An eval grades explainability of a returned decision without revealing protected post text or configured terms. A separate repeatable benchmark will record hardware, warm-up, iterations, dataset, and p95 for 10,000 subscriptions.

