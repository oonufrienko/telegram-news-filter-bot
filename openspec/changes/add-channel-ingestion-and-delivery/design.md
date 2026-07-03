# Design: Channel ingestion and delivery

## Ingestion boundary

One MTProto adapter emits immutable new-post envelopes. Edits and unsupported media-only updates are discarded. Albums are grouped by channel and grouped-media ID; the canonical item is the caption-bearing item or otherwise the lowest message ID. A subscription is eligible only when active, on the same canonical channel, and the canonical message ID is strictly greater than its activation watermark.

Only text or caption is passed to the deterministic matcher. Non-matches create no delivery. The per-channel observation watermark advances only after eligible processing is durably recorded.

## Notification and access state

Before delivery, current public username is resolved from canonical channel identity. Missing/invalid usernames inactivate the channel as `EXACT_LINK_UNAVAILABLE`; deleted/unreadable channels use `CHANNEL_UNAVAILABLE`. Links are constructed only as `https://t.me/<validated-username>/<canonical-message-id>`. Rendering escapes the selected parse mode and truncates only content at a Unicode-safe boundary, always preserving source and full link.

## Durable delivery workflow

SQLite uniqueness on subscription plus canonical source post provides one workflow per subscription. A pending encrypted minimal payload is claimed by one finite sending lease only while its subscription is active and not deleting. Deletion intent prevents new leases and waits for an existing lease to become success, explicit failure, or terminal `AMBIGUOUS_SEND_OUTCOME`; no send may begin after deletion commits.

Explicit Telegram flood/transient rejections and local pre-send failures may retry with bounded attempts and max(exponential backoff, retry_after). Explicit permanent rejection is terminal. Timeout/reset after bytes may have been sent is ambiguous and never retries. Success or any terminal state removes the pending payload while retaining sanitized lifetime deduplication identity.

