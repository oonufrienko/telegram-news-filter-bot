# Channel Ingestion and Delivery Specification

## Purpose

This capability receives newly observed posts from readable public Telegram
channels through one dedicated MTProto service account and delivers matching
posts to subscribers through the Telegram Bot API. It defines supported post
content, exact source-post links, durable per-subscription deduplication, and
bounded delivery failure handling; deterministic relevance classification is
owned by the matching capability.

## Requirements

### Requirement: New public-channel post ingestion

The system SHALL use one dedicated, operator-managed MTProto service account to
receive new posts from configured readable public channels (FR-11, TC-5,
TC-6). For an active subscription, it SHALL evaluate only a post first observed
after that subscription became active, and SHALL supply the post's text or media
caption to the matching capability. MTProto credentials and session data SHALL
come from secret configuration, SHALL NOT be committed to source control, and
SHALL NOT be emitted in logs (NFR-3, NFR-4).

#### Scenario: New text post is ingested for an active subscription

- **GIVEN** a subscription to a readable public channel is active
- **AND** the dedicated MTProto service account receives a new channel post with text after activation
- **WHEN** the ingestion handler processes the post
- **THEN** it supplies that text and the subscription context to the matching capability
- **AND** it identifies the channel and Telegram message ID needed to construct the exact source-post link

#### Scenario: New media caption is ingested

- **GIVEN** a subscription to a readable public channel is active
- **AND** the dedicated MTProto service account receives a new media post with a caption after activation
- **WHEN** the ingestion handler processes the post
- **THEN** it supplies the caption and the subscription context to the matching capability
- **AND** it does not download or analyze the attached media

#### Scenario: Album is treated as one source post

- **GIVEN** MTProto emits multiple updates for one grouped media album with a shared grouped-media identifier
- **WHEN** the ingestion handler processes the album
- **THEN** it selects the canonical album message containing the supported caption, or the lowest message ID when no item has a caption
- **AND** it submits at most one supported text or caption value for matching
- **AND** every delivery identity and direct link for the album uses that canonical message ID

#### Scenario: Post predating activation is ignored

- **GIVEN** a channel post existed before a subscription became active
- **WHEN** the post is returned by synchronization, reconnection, or history access after activation
- **THEN** the system does not submit the post for evaluation under that subscription
- **AND** it does not send a notification for that post

#### Scenario: Edited post is ignored

- **GIVEN** a channel post was previously observed
- **WHEN** MTProto reports an edit to that post
- **THEN** the system does not re-evaluate the edited content
- **AND** it does not create a new delivery for the edit

#### Scenario: Unsupported post content is ignored

- **GIVEN** a new channel post has neither text nor a media caption
- **WHEN** the ingestion handler processes the post
- **THEN** it does not submit media or extracted media content for matching
- **AND** it does not create a delivery for the post

#### Scenario: MTProto secrets remain protected

- **GIVEN** the service starts with operator-supplied MTProto credentials and session data
- **WHEN** configuration is loaded and channel updates are processed
- **THEN** the credentials and session data are read from secret configuration
- **AND** no credential or session value is emitted in application logs

### Requirement: Shared channel monitoring lifecycle

The system SHALL maintain one MTProto monitoring relationship per canonical
public channel while one or more active subscriptions reference it (FR-11). A
configured finite positive global channel cap SHALL bound simultaneously
monitored canonical channels. Activation failures SHALL be returned to the
setup capability as stable reason codes suitable for localized user guidance;
this capability does not define that guidance or claim subscription activation.

#### Scenario: First subscription joins a channel

- **GIVEN** no active subscription references a canonical public channel
- **AND** the global channel cap has not been reached
- **WHEN** activation is requested for the first validated subscription
- **THEN** the system joins the channel and catches up through the dedicated MTProto service account
- **AND** it obtains a successful Telegram current-head snapshot after catch-up
- **AND** it atomically persists the head message ID as the subscription activation watermark, marks the subscription active, and sets the channel reference count to one
- **AND** only after that transaction commits may the setup capability confirm activation

#### Scenario: Another subscription reuses channel monitoring

- **GIVEN** a canonical channel is already monitored for one active subscription
- **WHEN** activation is requested for another validated subscription to that channel
- **THEN** the system reuses the existing MTProto monitoring relationship and obtains a fresh Telegram current-head snapshot
- **AND** it atomically persists that head message ID as the new subscription's activation watermark, marks the subscription active, and increments the reference count
- **AND** only after that transaction commits may the setup capability confirm activation

#### Scenario: Last subscription leaves a channel

- **GIVEN** a monitored canonical channel has one remaining active subscription
- **WHEN** that subscription is deleted or made inactive
- **THEN** the system decrements the persisted reference count to zero atomically with the state change
- **AND** it leaves or stops monitoring the channel

#### Scenario: Channel cap rejects a new canonical channel

- **GIVEN** the configured global channel cap is reached
- **AND** a user attempts to activate a subscription for a canonical channel not already monitored
- **WHEN** the monitoring relationship would be created
- **THEN** the system does not join or monitor the additional channel
- **AND** it does not activate the subscription
- **AND** it returns `CHANNEL_CAP_REACHED` to the setup capability for localized recovery guidance

#### Scenario: First channel join fails

- **GIVEN** a first subscription requires a new MTProto monitoring relationship
- **AND** MTProto rejects or cannot complete the join
- **WHEN** activation is attempted
- **THEN** the subscription remains inactive and no channel reference is counted
- **AND** the system returns `CHANNEL_JOIN_FAILED` to the setup capability for localized recovery guidance

#### Scenario: Channel cap permits another subscription to an existing channel

- **GIVEN** the configured global channel cap is reached
- **AND** a canonical channel is already monitored
- **WHEN** another subscription to that channel is activated
- **THEN** the system reuses the existing monitoring relationship
- **AND** the global channel count does not increase

### Requirement: Persisted watermarks and reconnect recovery

The system SHALL define logical subscription activation as the successful
MTProto current-head snapshot taken after join and catch-up, atomically
persisted with active subscription state (FR-11). The current head message ID
SHALL be the per-subscription activation watermark, and only canonical message
IDs greater than it SHALL be eligible. The system SHALL also persist Telegram
update state and a per-channel observation watermark for reconnect recovery so
pre-activation backlog cannot be presented as new content.

#### Scenario: Subscription activation records its boundary

- **GIVEN** MTProto join and catch-up for a readable public channel have completed
- **AND** Telegram reports current head message ID `700`
- **WHEN** the activation transaction commits
- **THEN** it atomically stores `700` as the subscription activation watermark and marks the subscription active
- **AND** the setup capability may confirm activation only after that commit
- **AND** message ID `700` or lower is ineligible while a canonical message ID greater than `700` is eligible

#### Scenario: Current-head snapshot fails

- **GIVEN** channel join or reuse has been prepared
- **WHEN** MTProto cannot provide a successful current-head snapshot after catch-up
- **THEN** the system does not mark the subscription active or increment its committed reference count
- **AND** it returns `CHANNEL_HEAD_UNAVAILABLE` to the setup capability
- **AND** the setup capability does not confirm activation

#### Scenario: Reconnect resumes after the channel watermark

- **GIVEN** a monitored channel has persisted watermark `500`
- **AND** persisted Telegram update state identifies the last durably handled update
- **AND** the MTProto connection is restored after interruption
- **WHEN** the system resumes channel ingestion
- **THEN** it requests the Telegram update difference from the persisted update state and reconciles the current channel head
- **AND** it advances update state and the channel watermark only as canonical posts are durably handled
- **AND** it still applies each subscription's strict message-ID-greater-than-activation-watermark fence

#### Scenario: Reconnect difference contains pre-activation backlog

- **GIVEN** a subscription has activation watermark `700`
- **AND** Telegram difference recovery returns delayed or backlogged posts with message IDs through `700`
- **WHEN** recovered posts are evaluated for that subscription
- **THEN** every post with message ID `700` or lower is ignored regardless of update timestamp or receipt order
- **AND** no delivery workflow is created for that backlog

#### Scenario: Reconnect repeats an older post

- **GIVEN** a subscription activation watermark is `450`
- **AND** reconnect synchronization emits a post with message ID `450` or lower
- **WHEN** the post is considered for that subscription
- **THEN** the system ignores the post
- **AND** it creates no delivery workflow

### Requirement: Channel identity and access state transitions

The system SHALL track a canonical Telegram channel identity independently of
its mutable public username and SHALL re-resolve the current username before
constructing an exact post link (FR-11, FR-19). A channel SHALL become inactive
when it is no longer public/readable, has no resolvable exact post link, is
deleted, or the service account loses membership or authorization.

#### Scenario: Public channel username changes

- **GIVEN** a monitored channel retains its canonical Telegram identity but changes its public username
- **WHEN** the next matching post is prepared for delivery
- **THEN** the system resolves the current username for that canonical identity
- **AND** it constructs the exact source-post link with the current username and canonical message ID

#### Scenario: Channel loses an exact public link

- **GIVEN** a monitored channel becomes private or no longer has a public username
- **WHEN** the system re-resolves the channel
- **THEN** it marks monitoring and affected subscriptions inactive with reason `EXACT_LINK_UNAVAILABLE`
- **AND** it creates no notification with a stale, guessed, or channel-only link

#### Scenario: Channel is deleted or access is revoked

- **GIVEN** MTProto reports that a channel was deleted, became unreadable, or removed the service account
- **WHEN** the state transition is handled
- **THEN** the system marks monitoring and affected subscriptions inactive with reason `CHANNEL_UNAVAILABLE`
- **AND** it stops evaluating updates for those subscriptions

#### Scenario: MTProto service account logs out

- **GIVEN** MTProto reports that the dedicated service session is revoked or logged out
- **WHEN** the system handles the authorization failure
- **THEN** it marks ingestion unhealthy with reason `SERVICE_SESSION_REVOKED`
- **AND** it pauses all channel evaluation without deleting subscriptions, watermarks, or delivery identifiers
- **AND** it requires operator restoration rather than repeatedly attempting authentication

#### Scenario: Channel-state error matrix is deterministic

- **GIVEN** MTProto reports a username change, loss of an exact public link, channel deletion or access revocation, or service-session revocation
- **WHEN** the channel-state matrix classifies the event
- **THEN** a username change retains active state and refreshes the username
- **AND** loss of an exact public link makes affected subscriptions inactive as `EXACT_LINK_UNAVAILABLE`
- **AND** channel deletion or access revocation makes affected subscriptions inactive as `CHANNEL_UNAVAILABLE`
- **AND** service-session revocation pauses all ingestion as `SERVICE_SESSION_REVOKED` without deleting persisted state

### Requirement: Matching-post Bot API notification

For each matching post, the system SHALL send the owning subscriber a Telegram
Bot API notification containing the
source channel, supported post text or caption, and a direct link to the exact
public-channel post that triggered the match (FR-19, TC-5). Notification
messages and controls SHALL use Bot API features supported by current official
Telegram mobile and desktop clients (NFR-13). Before each send, the system SHALL
apply deterministic Telegram-safe escaping and truncation while preserving the
complete exact source-post link.

#### Scenario: Matching text post is delivered with its exact link

- **GIVEN** a public-channel text post has been classified as matching an active subscription
- **AND** its channel username is `example_channel`
- **AND** its Telegram message ID is `321`
- **WHEN** the system submits the notification through the Bot API
- **THEN** the notification identifies `example_channel` as the source
- **AND** it contains the supported post text
- **AND** it contains the direct source-post link `https://t.me/example_channel/321`
- **AND** the link does not point only to the channel landing page

#### Scenario: Matching captioned post is delivered with its exact link

- **GIVEN** a public-channel media post with a caption has been classified as matching an active subscription
- **WHEN** the system submits the notification through the Bot API
- **THEN** the notification identifies the source channel
- **AND** it contains the caption
- **AND** it contains a direct link whose channel and message ID identify that exact post
- **AND** it does not copy or attach the source media

#### Scenario: Exact post link cannot be constructed

- **GIVEN** an ingested item lacks the public channel username or Telegram message ID required for an exact source-post link
- **WHEN** the system considers creating a notification
- **THEN** it does not send a notification with a channel-only or guessed link
- **AND** it records a diagnosable delivery failure without logging the post body or search terms

#### Scenario: Long or markup-bearing content is formatted safely

- **GIVEN** a matching post contains Telegram markup characters or would make the notification exceed the selected Bot API message limit
- **WHEN** the notification is rendered
- **THEN** the renderer escapes content according to the selected Bot API parse mode
- **AND** it deterministically truncates only the post text or caption at a Unicode-safe boundary
- **AND** the source channel and complete exact-post link remain present
- **AND** repeated rendering of the same input produces the same output

### Requirement: Non-matching posts are not delivered

The system SHALL NOT create or send a notification when the matching capability
classifies a post as failing the threshold defined by FR-14 (FR-20).

#### Scenario: Post below the matching threshold is suppressed

- **GIVEN** a new supported post was evaluated for an active subscription
- **AND** the matching capability classified the post as not matching under FR-14
- **WHEN** the ingestion result is handled
- **THEN** no Bot API notification is submitted for that post and subscription
- **AND** no completed delivery is recorded for that post and subscription

### Requirement: Durable per-subscription deduplication

The system SHALL deliver a given channel post at most once per subscription,
including after repeated MTProto updates and process restarts (FR-21). PostgreSQL
SHALL durably identify a delivery by subscription and source post, and completed
delivery identifiers SHALL remain effective for the subscription's full
lifetime (NFR-10, TC-3). A post delivered under one subscription SHALL NOT
suppress delivery under another subscription. Send start and subscription
deletion SHALL be serialized by a durable lease protocol: a sender may enter
`sending` only while the subscription is active with no delete intent; deletion
SHALL first mark `deleting`, block new send leases, wait within the configured
finite lease deadline for an existing sender to reach a terminal state, and
only then commit deletion.

#### Scenario: Repeated update is deduplicated

- **GIVEN** a notification for a channel post completed for a subscription
- **WHEN** MTProto delivers the same channel post update again
- **THEN** the system detects the persisted completed delivery identifier
- **AND** it does not submit another Bot API notification for that subscription

#### Scenario: Completed delivery remains deduplicated after restart

- **GIVEN** a notification for a channel post completed for a subscription
- **AND** the service process restarts
- **WHEN** the same post is observed again after persisted subscriptions resume
- **THEN** the system reads the completed delivery identifier from PostgreSQL
- **AND** it does not submit another notification for that subscription

#### Scenario: Concurrent duplicate updates produce one notification

- **GIVEN** no completed delivery exists for a matching post and subscription
- **WHEN** two handlers concurrently process duplicate updates for that post and subscription
- **THEN** a database uniqueness or atomic-claim operation permits only one delivery workflow to own the delivery
- **AND** at most one successful notification is submitted for that subscription

#### Scenario: The same post matches two subscriptions

- **GIVEN** the same source post matches subscriptions A and B
- **AND** a completed delivery exists for subscription A only
- **WHEN** the post is processed for subscription B
- **THEN** subscription A's delivery identifier does not suppress subscription B
- **AND** subscription B can receive one notification

#### Scenario: Sender acquires a serialized sending lease

- **GIVEN** a delivery is pending and its owning subscription is active with no delete intent
- **WHEN** the sender atomically requests a send lease
- **THEN** the delivery enters `sending` with a finite lease deadline
- **AND** only that lease owner may begin the Bot API call

#### Scenario: Deletion intent wins before sending begins

- **GIVEN** a delivery is pending and no sender holds its sending lease
- **WHEN** deletion atomically marks the subscription `deleting`
- **THEN** every later send-lease request fails and no later Bot API call begins
- **AND** the pending delivery becomes terminally cancelled and its payload is deleted
- **AND** deletion may then commit

#### Scenario: Sending lease exists when deletion begins

- **GIVEN** a sender already holds a finite sending lease and may have begun its Bot API call
- **WHEN** deletion marks the subscription `deleting`
- **THEN** deletion blocks every new send lease
- **AND** it waits for the existing sender to record success, explicit failure, or ambiguous terminal outcome
- **AND** it commits deletion only after that sending state is terminal

#### Scenario: Existing sending lease reaches its deadline

- **GIVEN** deletion is waiting on an existing `sending` lease
- **AND** the sender has not recorded an outcome by the configured finite lease deadline
- **WHEN** the deadline is reached
- **THEN** the delivery is atomically terminalized as `AMBIGUOUS_SEND_OUTCOME`
- **AND** the pending payload is deleted and no retry is scheduled
- **AND** deletion may commit after the terminal transition

#### Scenario: No send starts after deletion commits

- **GIVEN** deletion of a subscription has committed
- **WHEN** any pending, retry, or recovered worker requests a send lease for that subscription
- **THEN** the request fails because no active owning subscription exists
- **AND** no Bot API call begins

### Requirement: Minimal protected pending-delivery payload

The system SHALL persist only the minimum pending payload required to perform a
bounded Bot API delivery and SHALL encrypt that payload at rest (FR-19, FR-22,
NFR-4, NFR-5). Pending payloads SHALL have a configured finite retention period
and SHALL be deleted immediately after success, terminal failure, cancellation,
or retention expiry; durable identifiers and sanitized delivery metadata SHALL
not contain post text or captions.

#### Scenario: Retryable delivery stores a minimal encrypted payload

- **GIVEN** a matching post requires Bot API delivery
- **WHEN** the durable delivery workflow is created
- **THEN** the system encrypts at rest only the rendered notification fields required for retry
- **AND** it stores the subscription and source-post delivery identity separately from that encrypted payload
- **AND** it assigns a finite expiry from configured pending retention

#### Scenario: Pending payload is removed after a final outcome

- **GIVEN** a pending delivery payload exists
- **WHEN** delivery succeeds, becomes terminally failed, or is cancelled by the serialized deletion protocol
- **THEN** the pending payload is deleted in the same durable outcome transition
- **AND** only the lifetime deduplication identifier and sanitized operational metadata remain

#### Scenario: Pending payload expires before an outcome

- **GIVEN** a pending payload reaches its configured finite retention deadline
- **WHEN** retention cleanup runs
- **THEN** the workflow becomes terminal with sanitized category `PENDING_PAYLOAD_EXPIRED`
- **AND** the encrypted payload is deleted
- **AND** no later send is attempted without that payload

### Requirement: Bounded and diagnosable delivery retries

When Telegram temporarily rejects delivery, the system SHALL retry through a
single durable delivery workflow without bypassing per-subscription
deduplication (FR-22). Bot API calls SHALL use a configured finite positive
maximum attempt count, exponential backoff, and Telegram `retry_after` when
provided (NFR-11). It SHALL retry only an explicit Telegram response known not
to have delivered the message; an ambiguous transport outcome after sending
began SHALL become terminal without retry to preserve FR-21 at-most-once
delivery. After the final permitted attempt, the system SHALL persist a
diagnosable terminal failure; logs and failure records SHALL omit post bodies,
search terms, tokens, credentials, and MTProto session data (NFR-5).

#### Scenario: Temporary rejection succeeds on retry

- **GIVEN** a claimed delivery has not completed
- **AND** Telegram temporarily rejects the first Bot API attempt
- **WHEN** the retry policy schedules another attempt below its configured maximum
- **THEN** it applies exponential backoff or the longer Telegram `retry_after` delay
- **AND** the retry uses the same subscription and source-post delivery identity
- **AND** a successful retry marks that identity completed exactly once

#### Scenario: Telegram supplies a retry-after delay

- **GIVEN** Telegram rejects a Bot API delivery with a `retry_after` value
- **WHEN** the system schedules the next permitted attempt
- **THEN** it waits at least the supplied `retry_after` duration
- **AND** it does not exceed the configured finite maximum attempt count

#### Scenario: Retry attempts are exhausted

- **GIVEN** every Bot API attempt for a delivery is rejected
- **WHEN** the configured maximum attempt count is reached
- **THEN** the system schedules no additional automatic attempt for that delivery
- **AND** it persists a terminal failure with the subscription identifier, source channel identifier, source message ID, attempt count, timestamp, and sanitized failure category
- **AND** the failure record contains no post body, search term, token, credential, or session data

#### Scenario: Ambiguous send outcome is not retried

- **GIVEN** a Bot API request may have reached Telegram
- **AND** the connection times out, resets, or otherwise fails without an explicit Telegram rejection
- **WHEN** the delivery worker classifies the outcome
- **THEN** it records terminal category `AMBIGUOUS_SEND_OUTCOME`
- **AND** it schedules no retry and makes no later automatic send for that delivery identity
- **AND** it deletes the pending payload

#### Scenario: Explicit permanent Telegram rejection is terminal

- **GIVEN** Telegram explicitly rejects a delivery with a non-retryable response such as blocked recipient or invalid destination
- **WHEN** the delivery worker classifies the response
- **THEN** it records a sanitized terminal failure without retry
- **AND** it deletes the pending payload

#### Scenario: Failure classification matrix is deterministic

- **GIVEN** a delivery attempt returns an explicit flood-limit or transient server rejection, an explicit permanent rejection, an ambiguous transport outcome, or a local pre-send failure
- **WHEN** the failure matrix classifies it
- **THEN** only explicit flood-limit or transient server rejections enter bounded retry
- **AND** explicit permanent rejections become terminal
- **AND** ambiguous outcomes become terminal as `AMBIGUOUS_SEND_OUTCOME`
- **AND** local failures occurring before any bytes are sent may retry within the same bounded policy

#### Scenario: Concurrent retry workers do not bypass deduplication

- **GIVEN** two workers attempt to resume the same pending delivery
- **WHEN** they contend for the durable delivery workflow
- **THEN** only one worker owns the next Bot API attempt
- **AND** a completed delivery prevents every later attempt for that subscription and source post

### Requirement: Timely and operable ingestion and delivery

Under normal operation, the system SHALL submit 95% of matching notifications
to Telegram within 30 seconds after receipt of the source
post (NFR-8). The production service SHALL expose a non-public or
access-controlled health signal and alert an operator when ingestion or
delivery remains unhealthy for five minutes (NFR-17).

#### Scenario: Delivery latency is measured in deployment

- **GIVEN** the production service receives matching posts under normal Telegram and database operation
- **WHEN** receipt-to-Bot-API-submission latency is measured over the release observation window
- **THEN** at least 95% of matching notifications are submitted within 30 seconds

#### Scenario: Persistent ingestion failure alerts an operator

- **GIVEN** the ingestion component remains unhealthy continuously for five minutes
- **WHEN** production health monitoring evaluates the access-controlled health signal
- **THEN** an operator alert is emitted
- **AND** the health signal is not exposed as a public unauthenticated operational endpoint

#### Scenario: Persistent delivery failure alerts an operator

- **GIVEN** the delivery component remains unhealthy continuously for five minutes
- **WHEN** production health monitoring evaluates the access-controlled health signal
- **THEN** an operator alert is emitted

### Requirement: Ingestion and delivery implementation quality

Automated tests SHALL cover duplicate updates and restart-safe deduplication
(NFR-6). The implementation SHALL compile in TypeScript strict mode, and unit
and integration tests, linting, and traceability gates SHALL pass before
release (NFR-15). The ingestion path SHALL use no AI model SDK, embedding API,
or AI inference endpoint (NFR-16).

#### Scenario: Capability release checks pass

- **GIVEN** a release candidate containing channel ingestion and delivery
- **WHEN** local release checks run
- **THEN** TypeScript strict compilation and linting succeed
- **AND** unit and integration tests prove duplicate-update and restart-safe deduplication behavior
- **AND** the dependency and runtime configuration audit finds no AI model SDK, embedding API, or AI inference endpoint in the ingestion path
- **AND** the traceability report maps FR-11, FR-19, FR-20, FR-21, FR-22 and the NFRs cited by this specification to passing or deploy-gated evidence

## Explicit Exclusions

- Historical backfill and edited-post re-evaluation are intentionally unsupported in MVP.
- Private, paid, restricted, or otherwise unreadable channels are intentionally unsupported in MVP.
- Media download or forwarding, OCR, speech recognition, image analysis, and other media-content extraction are intentionally unsupported in MVP.
- Deterministic text normalization, word-form normalization, threshold calculation, and relevance classification belong to the matching capability and are not redefined here.
- Channel setup and validation, subscription deletion, user-data deletion, and blocked-user cleanup belong to other capabilities.
- Delivery identifiers have no time-based expiry; their deletion behavior is specified by the data-lifecycle capability.
