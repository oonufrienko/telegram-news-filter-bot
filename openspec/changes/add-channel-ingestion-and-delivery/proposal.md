# Change: Add channel ingestion and delivery

## Why

Active subscriptions need a restart-safe path from newly observed MTProto posts to exact-post Bot API notifications. This path must preserve activation boundaries and at-most-once delivery under retries, duplicate updates, and deletion races.

## What Changes

- Add dedicated MTProto new-post ingestion with activation and observation watermarks.
- Add canonical album selection, text/caption-only matching, and channel-isolated matcher invocation.
- Add current-username resolution and exact `t.me/<username>/<message-id>` notification rendering.
- Add durable per-subscription delivery claims, leases, deletion fences, encrypted pending payloads, and terminal outcomes.
- Add bounded retry classification that retries explicit non-delivery only and terminalizes ambiguous outcomes.

## Impact

- Affected spec: `channel-ingestion-delivery`
- Affected code: MTProto adapter, ingestion coordinator, notification renderer, Bot API adapter, SQLite delivery workflow, retry worker, and tests
- Subscription setup UX, matcher internals, and lifecycle commands remain outside this change.

