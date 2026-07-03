# Product Brief — Telegram News Filter Bot

## Product context

The customer wants a Telegram bot that reduces the effort of watching Telegram
channels for relevant news. The organization, current operating process, user
volume, and deployment environment were not supplied. The working assumption is
that an end user currently reads or searches channels manually and wants prompt,
selective notifications inside Telegram.

The product must not use AI models or AI APIs. Relevance must be decided by a
transparent, deterministic rule that can be tested against examples.

## Problem and intended outcome

An end user tells the bot which Telegram channel interests them and provides a
phrase or a list of terms. The service watches new posts in that channel and
sends the user only posts that satisfy the configured matching rule. Matching is
case-insensitive and must tolerate the word-form variation implied by the
customer's example without turning a broad topical mention into a match.

The example suggests the following intended distinction:

- Query: `війна, росія, напад, планується, обстріл`.
- Expected match: a post containing equivalents of `росія`, `планується`, and
  `обстріл` (three of five concepts).
- Expected non-match: a post that only mentions equivalents of `війна` and
  `росія` (two of five concepts).

The proposed default is therefore a deterministic **at-least-60% concept match**
after Unicode normalization, case folding, and non-AI word-form normalization.
This interpretation was approved for the MVP on 2026-07-03.

## Actors and goals

| Actor | Goal |
|---|---|
| End user | Add a channel and terms, then receive only relevant new posts in their Telegram chat. |
| Service operator | Run the bot safely, configure Telegram credentials, and diagnose delivery failures without exposing user data or secrets. |
| Telegram | Supplies bot interactions and channel updates subject to the access method and Telegram platform limits. |

There is no separate username/password administrator or end-user account in the
proposed MVP. Telegram user identity is the account boundary.

## Key workflows

### Add monitoring

The user starts a private chat with the bot, submits a supported channel handle
or link, and then submits comma-separated terms. The bot validates whether the
selected channel can be read, explains any error, and confirms when monitoring
is active. Command identifiers are proposed to remain in English; user-facing
messages use the supported locale inferred from Telegram's `language_code`,
with English as fallback.

### Monitor and match

For each newly received post in an active channel, the service extracts the
supported textual content, normalizes it deterministically, and compares it with
each user's configured terms. The proposed rule rounds the 60% threshold up:
three of five terms are required, while two of five are insufficient. Each
subscription is evaluated independently, so one user's settings cannot affect
another user's notifications.

### Deliver

When the threshold is met, the bot sends the subscribing user one notification
that identifies the source and contains the post text/caption and a post link
that opens the exact channel message which triggered the match. A subscription
cannot be activated if such a direct link cannot be produced. Durable
deduplication prevents the same channel post from being delivered twice for the
same subscription, including after a restart.

### Remove subscriptions and user data

The user can inspect subscriptions with `/list`, start another with `/add`, and
remove one subscription with `/remove`, which also deletes its delivery
identifiers. The `/delete_data` command permanently deletes all data
belonging to that user after confirmation. If Telegram reports that the user
blocked the bot, the service performs the same complete deletion automatically.
Delivery identifiers otherwise remain for the full lifetime of their
subscription; channel post content is not retained after delivery/retry.

## Approved MVP boundary

The MVP covers private bot chat, adding public Telegram channels, adding one
comma-separated term set per subscription, monitoring posts published after
activation, deterministic case-insensitive and word-form-aware matching,
localized interaction, delivery, durable lifetime deduplication, subscription
removal, and complete user-data deletion.

The MVP runs as one Docker container/process with one SQLite database stored on
a persistent server disk. SQLite uses WAL, foreign-key enforcement, and a
bounded busy timeout; horizontal replicas are not supported. Automated
off-server backups and RPO/RTO guarantees are deferred. A manual consistent
snapshot procedure will be documented, but without an off-server copy the
deployment is not fully production-safe against VPS disk loss.

The recommended access mode is a dedicated read-only MTProto service account,
because Bot API alone cannot monitor an arbitrary public channel merely from a
user-supplied link. If the customer selects Bot API-only mode, the MVP is instead
limited to channels that add the bot and permit it to receive channel posts.

Recommended MVP exclusions are historical backfill, edited-post re-evaluation,
private/paid/restricted channels, media-file replication, OCR, speech-to-text,
semantic/synonym matching, an administration web UI, and user-defined thresholds.
These exclusions are defaults, not approved scope.

## Future phase

No Future features have been approved. Possible candidates to evaluate after
MVP evidence are subscription editing/pause controls, history scans,
edited-post processing, broader locale coverage, private-channel support,
media handling, and user-selectable matching modes. They are not commitments.

## Success indicators

- The two supplied Ukrainian examples produce the expected match/non-match
  result under the signed-off deterministic rule.
- A qualifying new post results in one user notification and survives a service
  restart without duplicate delivery.
- Every notification links to the exact source-channel post that triggered it.
- Users receive no post for a channel or rule they did not configure.
- No runtime or matching path calls an AI model or AI service.

## Principal product risks

- Telegram access mode changes the reachable channel set, credentials, security
  obligations, and operating risk.
- Word-form normalization and the threshold are not fully specified; different
  deterministic algorithms can disagree at language boundaries.
- Locale breadth, expected scale, availability, and retention requirements are
  absent from the raw request and require confirmation.
