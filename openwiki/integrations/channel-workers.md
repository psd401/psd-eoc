---
type: Integration
title: Channel workers (email, SMS, push)
description: The workers package that turns destination-free dispatch batches into provider sends for SES email, AWS End User Messaging SMS, and Expo or direct APNs/FCM push, with the shared attempt processor, idempotency, retry, pacing, evidence-writeback, receipt, and callback rules.
tags: [workers, email, sms, push, ses, expo, apns, fcm, idempotency]
openwiki:
  roles: [integration, architecture]
  change_kinds: [provider, delivery, idempotency, dark-launch]
  source_paths:
    - workers/README.md
    - workers/shared/processor.ts
    - workers/shared/attempt.ts
    - workers/shared/batch-message.ts
    - workers/shared/retry.ts
    - workers/shared/pacing.ts
    - workers/shared/terminal-failure.ts
    - workers/shared/delivery-state-client.ts
    - workers/shared/attempt-execution-client.ts
    - workers/email/service.ts
    - workers/email/runtime.ts
    - workers/email/queue-runtime.ts
    - workers/email/ses-adapter.ts
    - workers/email/callback-service.ts
    - workers/sms/service.ts
    - workers/sms/runtime.ts
    - workers/sms/worker.ts
    - workers/sms/delivery-events.ts
    - workers/push/service.ts
    - workers/push/worker.ts
    - workers/push/direct-worker.ts
    - workers/push/receipt-lifecycle.ts
    - workers/push/runtime.ts
    - workers/push/state-client.ts
    - packages/server/app/api/internal/expo-push-runtime/route.ts
    - packages/server/app/api/internal/expo-push-runtime/runtime.ts
    - packages/server/lib/notify/expo-push-runtime-store.ts
    - packages/contracts/src/push-runtime.ts
  symbols: [WorkerAttemptProcessor, AttemptIdempotentProviderAdapter, AttemptExecutionStore, parseWorkerBatchMessage, parseWorkerAttemptWorkItem, DeliveryStateWritebackClient, DEFAULT_RETRY_POLICY, SesEmailRuntime, SesV2EmailAdapter, AwsEumSmsRuntime, processSmsWorkItem, SmsDeliveryEventProcessor, ExpoPushWorker, ExpoPushRuntime, ExpoPushRuntimeClient, PushProviderRouter, DirectPushWorker, runEmailService, runSmsService, runExpoPushService, EMAIL_WORKER_CONCURRENCY, EMAIL_BATCH_SEND_CONCURRENCY, SMS_SEND_CONCURRENCY, createSendPacer, forEachConcurrently, retireMessage, isTerminalFailure, createExpoPushRuntimeRouteHandler, ExpoPushRuntimeStoreError]
  test_paths:
    - workers/shared/processor.test.ts
    - workers/shared/retry.test.ts
    - workers/shared/pacing.test.ts
    - workers/shared/batch-message.test.ts
    - workers/shared/delivery-state-client.test.ts
    - workers/email/runtime.test.ts
    - workers/email/service.test.ts
    - workers/email/queue-runtime.test.ts
    - workers/email/ses-adapter.test.ts
    - workers/email/callback-service.test.ts
    - workers/sms/runtime.test.ts
    - workers/sms/service.test.ts
    - workers/sms/delivery-events.test.ts
    - workers/sms/sms-policy.test.ts
    - workers/push/worker.test.ts
    - workers/push/direct-worker.test.ts
    - workers/push/receipt-lifecycle.test.ts
    - workers/push/service.test.ts
    - workers/push/runtime.test.ts
    - workers/push/provider-comparison.test.ts
    - packages/server/app/api/internal/expo-push-runtime/runtime.test.ts
  invariants:
    - Workers never mutate events and never receive destinations over SQS; endpoints come from the batch's pinned roster snapshot.
    - ChannelAttempt id is unique per (batchId, endpointId, attemptNumber) and is the provider idempotency key.
    - provider-accepted is not delivered; ambiguous outcomes append unknown and are never blindly resent.
    - Shared worker code contains no channel provider SDK; the only AWS SDK import in shared code is the SQS helper for dead-letter retirement; dev and CI use fail-closed mocks.
    - A drill never renders or transmits as real; real and drill classification is checked at every queue and provider boundary.
  validation_commands:
    - bun test workers/shared
    - bun test workers/email workers/sms workers/push
    - bun test packages/server/app/api/internal/expo-push-runtime
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T08:08:26.722Z
sources:
  - id: openwiki-source-a44d362c55971b591e98557a
    resource: repo://docs/INTEGRATIONS.md
  - id: openwiki-source-f8cab00eb4f8c16a59021245
    resource: repo://packages/contracts/src/push-runtime.ts
  - id: openwiki-source-e8df24a43dc49fcdd4c625f5
    resource: repo://packages/server/app/api/devices/internal/push-endpoint-eligibility/route.ts
  - id: openwiki-source-d51e933abb68c29fb27def0a
    resource: repo://packages/server/app/api/internal/attempt-execution/route.ts
  - id: openwiki-source-228398826d992bc11d7bd0b7
    resource: repo://packages/server/app/api/internal/expo-push-runtime/runtime.test.ts
  - id: openwiki-source-7c8a3b47001f537ee500cc8a
    resource: repo://packages/server/app/api/internal/expo-push-runtime/runtime.ts
  - id: openwiki-source-4b18ec80b70406acd9cdd24f
    resource: repo://packages/server/app/api/webhooks/ses/runtime.ts
  - id: openwiki-source-75a62e45ab1874905b69f789
    resource: repo://packages/server/lib/push-provider-cutover.ts
  - id: openwiki-source-6cecdca4c662646e8468d9ff
    resource: repo://workers/email/aws-client.ts
  - id: openwiki-source-51ed3ec0697b3087b1dcec1f
    resource: repo://workers/email/callback-service.ts
  - id: openwiki-source-eb7c734eb6b9a808b103e846
    resource: repo://workers/email/email-message.ts
  - id: openwiki-source-1c881fc14b97816f46655576
    resource: repo://workers/email/queue-runtime.ts
  - id: openwiki-source-54b90a1ab8963367fe40b3f0
    resource: repo://workers/email/runtime.ts
  - id: openwiki-source-312b4b4f38962405460165ca
    resource: repo://workers/email/service.ts
  - id: openwiki-source-c2022b88f89817990cef3059
    resource: repo://workers/email/ses-adapter.ts
  - id: openwiki-source-5a15750e1d403930c95a77fb
    resource: repo://workers/push/adapter.ts
  - id: openwiki-source-943e017c0a3a076e095c73be
    resource: repo://workers/push/direct-worker.ts
  - id: openwiki-source-3134d7a5a4487ab7e023082f
    resource: repo://workers/push/mock.ts
  - id: openwiki-source-08f5854502ff9143fb021c78
    resource: repo://workers/push/protocol.ts
  - id: openwiki-source-81763a371b3be285dcb0add2
    resource: repo://workers/push/receipt-lifecycle.test.ts
  - id: openwiki-source-a865c36d4f278159caa99108
    resource: repo://workers/push/runtime.ts
  - id: openwiki-source-018584a58be51003fc767c43
    resource: repo://workers/push/service.ts
  - id: openwiki-source-84310b0f0deb725d4f523450
    resource: repo://workers/push/state-client.ts
  - id: openwiki-source-be42fc722b2001bf19d30909
    resource: repo://workers/push/transport.ts
  - id: openwiki-source-85f33f0aab37556b39893fd4
    resource: repo://workers/push/worker.ts
  - id: openwiki-source-f779bc63032065a704cb1bdf
    resource: repo://workers/README.md
  - id: openwiki-source-1d9f216a997ec38cd778ba3c
    resource: repo://workers/shared/attempt-execution-client.ts
  - id: openwiki-source-b1b4afcc39dc3d7367bd0efa
    resource: repo://workers/shared/attempt.ts
  - id: openwiki-source-87bd140796a587112a190f9e
    resource: repo://workers/shared/batch-message.ts
  - id: openwiki-source-54d9fe273320a1a8df3af716
    resource: repo://workers/shared/delivery-state-client.ts
  - id: openwiki-source-590c264f01f5d47f37a9a114
    resource: repo://workers/shared/pacing.ts
  - id: openwiki-source-9a1c6c9be23845b9efe74c23
    resource: repo://workers/shared/processor.ts
  - id: openwiki-source-b8b6537aa617a846a61f8218
    resource: repo://workers/shared/retry.ts
  - id: openwiki-source-61c1845d34edfeba765ace7e
    resource: repo://workers/shared/terminal-failure.ts
  - id: openwiki-source-5bdc47f6f4908479ae716ca6
    resource: repo://workers/sms/aws-eum-adapter.test.ts
  - id: openwiki-source-f7e6d2edfe58673a3b4ebaff
    resource: repo://workers/sms/aws-eum-client.ts
  - id: openwiki-source-04032c76793d0002a0d61ed6
    resource: repo://workers/sms/delivery-events.ts
  - id: openwiki-source-9ae2ca0b71faac50b7359972
    resource: repo://workers/sms/runtime.ts
  - id: openwiki-source-80cff795fdca9d5024786b11
    resource: repo://workers/sms/service.ts
  - id: openwiki-source-e1ac1af508ce76e0f7ed0811
    resource: repo://workers/sms/worker.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-14T08:08:26.722Z" }
---

# Channel workers (`workers/`)

Workers are the at-least-once boundary after authorization. They may record delivery attempts and hand rendered copy to one provider; they cannot start, reactivate, all-clear, close, or otherwise mutate an event. The package-level rules are in [`workers/README.md`](../../workers/README.md) (authoritative prose; this page maps it to code). The upstream half of the flow, the batch contract, and delivery truth states live in the [notification pipeline](../domain/notification-pipeline.md); the AWS wiring (queues, ECS services, secrets) is in [infrastructure](../operations/infrastructure.md).

```mermaid
sequenceDiagram
  participant Q as Channel SQS queue
  participant W as Worker (email, sms, push)
  participant S as Server internal routes
  participant P as Provider
  Q->>W: raw DispatchBatch (no destinations)
  W->>S: resolve page of work items from pinned roster
  S-->>W: ChannelAttempt + Endpoint per recipient
  W->>W: parseWorkerAttemptWorkItem(batch, attempt, endpoint)
  W->>S: lookup, then claim under lease (attempt-execution)
  W->>S: attempted evidence (delivery-state)
  W->>P: send with attempt.id as idempotency key
  P-->>W: accepted, failed, or ambiguous
  W->>S: complete execution, then outcome evidence (delivery-state)
  W->>Q: delete message only after durable handling
```

Caption: per-attempt worker flow. A retry is a new immutable attempt with the next attempt number and a new ID, scheduled through the channel's attempt-reference queue message.

## Entry points and queues

Each channel runs as a long-polling ECS service whose entrypoint is a `run*Service` function. Each service reads its configuration from environment variables and refuses to start unless the provider's explicit opt-ins are present.

| Channel | Entry and services | Queues and messages | Provider path | Notes |
| --- | --- | --- | --- | --- |
| Email | `email/service.ts` (`runEmailService`), `queue-runtime.ts` (`EmailQueueRuntime`), `runtime.ts` (`SesEmailRuntime`), `ses-adapter.ts` (`SesV2EmailAdapter`) | Batch queue, carrying a raw batch or an `ses-email-attempt-reference` retry | SES v2 `SendEmail` through `aws-client.ts`, guarded by a durable send ledger | Callbacks arrive through a separate SNS-to-SQS consumer, `callback-service.ts`. |
| SMS | `sms/service.ts` (`runSmsService`), `runtime.ts` (`AwsEumSmsRuntime`), `worker.ts` (`processSmsWorkItem`), `aws-eum-adapter.ts`, `delivery-events.ts`, `opt-out.ts` | Work queue (batches, `sms-attempt-reference` retries, opt-out reconciliation messages) and a separate receipt queue fed by EventBridge delivery events | AWS End User Messaging SMS (single-attempt client, see pacing below) | Delivery truth comes from EventBridge receipts; STOP and managed opt-outs are recorded through the lifecycle capability. |
| Push, Expo | `push/service.ts` (`runExpoPushService`), `runtime.ts` (`ExpoPushRuntime`), `worker.ts` (`ExpoPushWorker`), `adapter.ts` (`LedgeredExpoPushAdapter`), `receipt-lifecycle.ts` (`ExpoReceiptLifecycle`) | Push queue (batches and `expo-push-attempt-reference` retries); receipt polls run from the same service loop once a minute | Expo Push send and receipt APIs; durable Expo state through the server's `expo-push-runtime` route | Ticket acceptance is `provider-accepted`; receipts confirm Expo handoff, not device arrival. |
| Push, direct | `push/direct-worker.ts` (`DirectPushWorker`, `PushProviderRouter`), `direct-adapter.ts` (`LedgeredDirectPushAdapter`), `apns-transport.ts`, `fcm-transport.ts` | Same push queue; routed by endpoint | APNs HTTP/2 and FCM HTTP v1, selected per platform by cutover | Handoff only; the worker never creates Expo receipts or delivery truth. |

Two SQS message shapes recur across channels. A batch message is the raw canonical `DispatchBatch`, with no wrapper. A reference message names one retained `ChannelAttempt` to continue after a retry delay. Retries never reuse an ID: the reference points to a new attempt the server has already created.

## Shared core (`workers/shared`)

- **Batch message parsing.** `batch-message.ts` `parseWorkerBatchMessage` accepts only the canonical `DispatchBatchSchema` body, rejects bodies over 256 KiB, and fails closed on invented wrappers, extra fields, classification drift, or unknown channels. The dedup key for an at-least-once delivery is the batch ID.
- **Work-item validation.** `attempt.ts` `parseWorkerAttemptWorkItem` requires exactly `{ batch, attempt, endpoint }` and proves that channel, event ID and kind, template mode, purpose, event-type version, roster snapshot, population, endpoint, and attempt identities agree. It also requires an active endpoint. A `synthetic` population must resolve to an endpoint that is provably unroutable (a `synthetic-unroutable:` push token, a `.invalid` email domain, or a reserved phone number pattern). Errors never repeat a destination.
- **Fingerprint.** `workerAttemptFingerprint` is a SHA-256 over stable JSON of the validated work item. It is a PII-safe binding of a stable attempt ID to its exact immutable work, so a reused attempt ID with different content is a conflict rather than a second send.
- **Attempt execution store.** `AttemptExecutionStore` persists claims, completions, and releases. Production stores are server-backed through `attempt-execution-client.ts`, which posts to `/api/internal/attempt-execution`. A Lambda-local map is not a production store.
- **Processor.** `WorkerAttemptProcessor` owns the lifecycle of one attempt; see the next section.
- **Retry policy.** `retry.ts` defines `DEFAULT_RETRY_POLICY`: 5 attempts, 1 s base delay, 30 s cap, multiplier 2, and 20% jitter. `parseRetryPolicy` bounds any override (at most 10 attempts, delays between 100 ms and 15 minutes). `ProviderDispatchError` and `normalizeProviderFailure` reduce untrusted provider errors to bounded uppercase codes plus an optional SHA-256 digest; any other thrown value is classified as ambiguous.
- **Evidence writeback.** `delivery-state-client.ts` `DeliveryStateWritebackClient` is the only writer of delivery evidence. It posts to `POST /api/internal/delivery-state` only, validates the attempt and the evidence input strictly, refuses `accepted` and `recorded` as worker input states, caps responses at 64 KiB, and never includes a token or response body in an error.

## The attempt processor

`WorkerAttemptProcessor.process` is the single place where a provider can be called. For one validated work item it does the following, in order.

1. **Adapter identity check.** The adapter's channel and integration ID must match the batch exactly, or the call throws `ADAPTER_MISMATCH`. At construction `validateAdapter` requires `attempt-id-idempotent` semantics and a safe provider name.
2. **Lookup.** The store's read-only `lookup` returns `missing`, `reclaimable`, `in-progress`, or `completed`. A completed record replays only the writeback of its stored evidence, with `replayed: true`. An in-progress record returns `in-progress` with a retry delay and sends nothing.
3. **Adapter recovery.** If the adapter implements the optional read-only `recover`, the processor consults it before any claim. A recovered outcome or provider error is completed under a new claim and then written back. An in-progress recovery blocks the resend.
4. **Send gate.** If provider sends are disabled (`providerSendEnabled: false`), the processor throws `PROVIDER_SEND_DISABLED` after lookup and recovery have run. Retained truth can still replay; no new claim is created. An attempt beyond the retry budget throws `RETRY_BUDGET_EXCEEDED`.
5. **Claim.** `store.claim` either acquires a lease with a fencing token, reports a completed record, or reports in progress. Only a successful claim may proceed.
6. **First authorization.** The optional `authorizeProviderSend` check runs. Missing, stale, or unreadable control truth resolves to `false`; a denied send releases the claim and throws `PROVIDER_SEND_DISABLED`.
7. **Attempted evidence.** `attempted` evidence is appended for the attempt. If that write fails, the claim is released and the error is rethrown, so nothing reached the provider.
8. **Provider rate wait.** The optional `paceProviderSend` runs here. A failed wait releases the claim like a denied send.
9. **Final authorization.** The authorization check runs again. This is the processor's last awaited operation before `adapter.send`; the provider handoff linearizes in the adapter's own ledger transaction.
10. **Send.** The adapter receives the immutable work item and `idempotencyKey = attempt.id`. A thrown error is classified by `decideProviderRetry`: a safe-to-retry failure below the attempt cap becomes a retry completion; a terminal failure becomes `failed` evidence; anything else becomes `unknown`.
11. **Validation of the result.** A malformed adapter result is converted to `unknown` with `PROVIDER_OUTCOME_INVALID` rather than released, because the adapter may already have crossed the provider boundary.
12. **Completion.** `store.complete` persists the final outcome, or the retry schedule with the outcome, before outcome evidence is written. A completion-store failure throws `IDEMPOTENCY_STORE_FAILED` and never releases the claim, so no blind resend can occur.
13. **Outcome evidence.** The outcome is appended through the writeback client. The result is one of `completed`, `dlq` (for `failed`, `expired`, or `unknown`), `retry`, or `in-progress`.

```mermaid
stateDiagram-v2
  [*] --> Lookup
  Lookup --> Replay: completed record
  Lookup --> Blocked: in-progress record
  Lookup --> Recover: missing or reclaimable
  Recover --> Replay: adapter outcome or error
  Recover --> Blocked: adapter in progress
  Recover --> Claim: adapter missing
  Claim --> Authorize: lease acquired
  Authorize --> Release: denied
  Authorize --> Attempted: allowed
  Attempted --> Pace
  Pace --> Release: rate wait failed
  Pace --> Final: slot reserved
  Final --> Release: denied
  Final --> Send: allowed
  Send --> Retry: safe-to-retry below cap
  Send --> Final_evidence: accepted, delivered, failed, expired, or unknown
  Retry --> Retry_evidence
  Replay --> [*]
  Blocked --> [*]
  Release --> [*]
  Retry_evidence --> [*]
  Final_evidence --> [*]
```

Caption: the processor's decision points. `Release` returns the claim without a provider call; no path after `Send` releases the claim.

Two invariants follow from this order. A provider call never happens between the final authorization and `send` (the rate wait runs before it). A crash after the provider side effect but before completion leaves a claim that only adapter idempotency can safely resolve.

## Failure semantics and classification

- **Safe retry.** A failure proven safe to retry completes the current attempt with truthful `failed` evidence and persists the retry schedule (`nextAttemptNumber`, `delayMilliseconds`, `reasonCode`) in the same completion. The scheduled retry is a new attempt. When the retry budget is exhausted, the decision becomes `PROVIDER_RETRY_EXHAUSTED` in DLQ.
- **Ambiguity.** A raw transport exception, an unclassified error, or a response without a provider message ID becomes `unknown` (`PROVIDER_OUTCOME_AMBIGUOUS` or an adapter code). `unknown` is an ordinary visible truth state and is never resent automatically.
- **Terminal failure.** A terminal provider failure becomes `failed` evidence with a bounded reason code and is routed to DLQ without retry.
- **Recovery errors.** Failures in lookup, recovery, or the claim store raise `IDEMPOTENCY_STORE_FAILED`, which leaves the queue message to redrive.
- **Bounded codes.** External errors are untrusted and never persisted raw. Provider reason codes must match an uppercase-and-digit pattern, and digests are SHA-256 only.

## Terminal failures and queue retirement

Message-level failures are handled in `shared/terminal-failure.ts`. An error is terminal only when it, or a `cause` within eight levels, declares `retryable: false`. An unclassified error stays retryable. A terminal message is retired immediately: it is sent to the dead-letter queue first, then deleted from the source queue. The copy comes before the delete, so a failure between the two duplicates evidence rather than losing it. The email, SMS, and push services all use this path; other failures are left to the queue's redrive policy and alarm.

## Email

**Configuration gate.** `readEmailServiceConfiguration` requires `PSD_EOC_EMAIL_RUNTIME_MODE=enabled`, `PSD_EOC_SES_PROVIDER_AUTHORIZED=true`, and `PSD_EOC_SES_CREDENTIAL_STATUS=verified`. Without all three the service fails with `FEATURE_DISABLED`. It also needs three tokens of at least 32 characters, each for a single capability: attempt execution, delivery state, and the email runtime.

**Polling.** `runEmailService` runs `EMAIL_WORKER_CONCURRENCY` (4) poll loops inside one task. Each loop receives one message, keeps its visibility timeout alive with a heartbeat, and processes it. The loops run side by side because one serial loop let the queue fall minutes behind during a drill. A loop that throws stops its siblings, and the service rejects only after every loop has returned, so the task restarts whole. A message that fails envelope validation is left to the redrive policy.

**Batch processing.** `EmailQueueRuntime` parses either a batch or a retry reference. A batch resolves pages of work items from the server's pinned roster and sends up to `EMAIL_BATCH_SEND_CONCURRENCY` (4) recipients at once through `forEachConcurrently`. A retry reference is resolved through `resolveRetry`; a not-before result returns the message to the queue with a visibility delay of at most 12 hours. A retry that the processor returns is re-published as a delayed attempt reference of at most 900 seconds. Batch currency for each email item is checked on the server, not in the worker (see [send-time currency](../domain/notification-pipeline.md#send-time-currency)).

**Provider adapter.** `SesV2EmailAdapter` implements the attempt-idempotent contract with a durable send ledger rather than a provider idempotency token. Before calling SES it claims the attempt under a lease and fingerprints the exact request input. A completed claim returns its stored outcome. A conflicting claim is a terminal failure. A raw SES transport error or an explicitly ambiguous error becomes `unknown`; a `safe-to-retry` error is recorded as failed in the ledger and rethrown so the processor can schedule a new attempt. A missing SES `MessageId` is `unknown`. A ledger completion failure does not release the claim, so the attempt cannot be resent. Partner alerts (#597) are sent under the partner configuration set so that their bounces and complaints are partner facts. The SES client is built with `maxAttempts: 1`.

**Runtime modes.** `SesEmailRuntime` is dark unless its `mode` is enabled. Enabled mode requires a durable ledger, attempt execution, evidence writer, and a fresh send authorizer. Queue invocations must come from the configured queue ARN and carry a verified SQS-source authorization, or they are rejected as `INVOCATION_UNVERIFIED`.

**Callbacks.** SES events arrive through SNS into a separate callback queue. `callback-service.ts` (`runEmailCallbackService`) parses the SNS envelope shape and checks the topic ARN, then forwards the raw body to the server's `/api/webhooks/ses` route with `redirect: 'error'`. The worker does not verify the signature; the server route verifies the SNS signature using `workers/email/sns-signature.ts`. Evidence then flows from the route into delivery state. A callback is deleted only after the server answers `204`; any other response leaves it for redrive.

## SMS

**Configuration and runtime.** `AwsEumSmsRuntime` is dark by default. Construction performs no network I/O. An enabled mode supplies a fresh `authorizeProviderSend` check, which the adapter and processor both call; AWS SDK calls use a single-attempt client. The runtime validates the work-queue and schedule ARNs and refuses invocations that are not authorized. Scheduled opt-out reconciliation and opt-in recording run only in enabled mode.

**Two loops.** `runSmsService` runs one long-poll loop for the work queue and one for the receipt queue, so an idle queue never holds back the other. A loop that throws stops its sibling, and the service fails only after both return. A heartbeat is logged every five minutes, which the health alarm depends on.

**Send concurrency.** Each batch page is processed through `forEachConcurrently` with `SMS_SEND_CONCURRENCY` (4). Each recipient is its own attempt with its own lease. Retries are scheduled by creating a new attempt, persisting the retry schedule through the runtime state client, and enqueuing an `sms-attempt-reference` message with a delay of at most 900 seconds.

**Delivery receipts.** `SmsDeliveryEventProcessor` handles `aws.sms-voice` `Text Message Delivery Status Updated` events. It authenticates the EventBridge invocation and then correlates by the retained provider message ID, not by an attempt ID in the event. AWS End User Messaging does not normally echo the send's context, so a receipt without an attempt ID is still matched by message ID. Events older than 7 days or more than 5 minutes in the future are rejected by time validation. A receipt that correlates to no retained send and carries no attempt ID is `unmatched`; it is deferred on a 15, 30, 60, and 120-second schedule to allow for a send whose message ID is not yet written, then acknowledged without writing evidence. It never goes to DLQ. A receipt that carries a later fact after a different terminal state is acknowledged, and `EARLIER_FACT_RETAINED` is logged rather than changing truth.

**Managed opt-outs.** After the processor returns a provider failure whose reason is `DESTINATION_PHONE_NUMBER_OPTED_OUT`, `processSmsWorkItem` records that conflict through the `record-sms-opt-out` lifecycle capability against the already resolved endpoint. If that write fails, the invocation fails and the replay completes only the idempotent append, never a second provider send. STOP handling and reconciliation of AWS-managed opt-out lists are described in `opt-out.ts`; the policy itself lives on the server (`lib/notify/sms-policy.ts`).

## Push

**Provider selection.** `PSD_EOC_PUSH_PROVIDER_CUTOVER` is a canonical JSON value with a selection for each platform: `expo` or `direct`. `push/service.ts` requires it to round-trip exactly. Selecting `direct` on either platform requires `PSD_EOC_DIRECT_PUSH_PROVIDER_AUTHORIZED=true` and verified APNs and FCM credential statuses; otherwise the service fails closed. The server-side selection helper (`packages/server/lib/push-provider-cutover.ts`) maps `direct` to APNs on iOS and FCM on Android.

**Routing.** `PushProviderRouter` routes each work item from its immutable endpoint selection, meaning the provider and platform recorded on the endpoint, never from token shape. Legacy `expo-push` batches go to a legacy Expo worker; `mobile-push` batches go to the Expo worker, APNs, or FCM depending on the endpoint. A disabled direct worker rejects with `FEATURE_DISABLED`.

**Eligibility and invalidation.** Before provider I/O, both the Expo and direct workers ask the server's `/api/devices/internal/push-endpoint-eligibility` route whether the endpoint is still eligible. Missing or stale truth denies the send. Endpoint invalidation is written through `/api/devices/internal/push-token-invalidation`: a direct worker invalidates the endpoint only after the `failed` evidence for `APNS_BAD_DEVICE_TOKEN`, `APNS_UNREGISTERED`, `FCM_INVALID_ARGUMENT`, or `FCM_UNREGISTERED` is durably recorded, and an Expo worker does the same for `EXPO_DEVICE_NOT_REGISTERED`.

**Expo durable state.** `ExpoPushRuntime` (`push/runtime.ts`) is the queue orchestration for Expo push and keeps no durable state of its own. Provider-I/O claims and completions, receipt schedules and due-receipt claims, receipt decisions, retry schedules, batch pages, and retry resolution all go through `ExpoPushRuntimeClient` (`push/state-client.ts`) to `POST /api/internal/expo-push-runtime`. That server route is a worker-only persistence boundary. It checks the bearer credential before it reads the body or opens the store, accepts only the operations in `ExpoPushRuntimeRequestSchema` (`packages/contracts/src/push-runtime.ts`), maps a store-level conflict to `409` with its code, and answers any other store failure with a fixed-message `503` so database detail never leaves the server. The worker reads each retry reference through `resolve-retry`: a not-before result becomes a queue visibility delay of 1 to 43,200 seconds. A batch is resolved in cursor-paged pages; every attempt in a page settles before any failure is reported, and the reported error carries the collected codes rather than a bare `ATTEMPT_FAILED`. Once a minute the push service runs due receipt polls and samples the stuck-outbox count through the same route, logging only counts and bounded codes; a failure in either is logged and does not stop the receive loop.

**Expo tickets and receipts.** An accepted Expo ticket completes as `provider-accepted` and schedules a receipt poll. `ExpoReceiptLifecycle` polls receipts first after 15 minutes, with bounded retries and a 23-hour-45-minute horizon. A receipt with status `ok` completes the attempt without writing `delivered` evidence, because Expo exposes no device-level delivery signal. `ExpoPushWorker` throws if an adapter ever returns `delivered`.

**Direct APNs and FCM.** `DirectPushWorker` shares the attempt processor with `LedgeredDirectPushAdapter`. APNs and FCM handoffs are `provider-accepted` at most; the direct worker also refuses any `delivered` outcome. APNs uses an ES256 JWT credential refreshed well inside its one-hour limit; FCM uses an OAuth access token refreshed with a five-minute skew.

**Populations.** Staff batches and a live incident's partner alerts (#597) use the live push and email paths. The push adapters and transport refuse only the `synthetic` population. The mock Expo transport in `push/mock.ts` accepts only synthetic work.

## Pacing and concurrency

Two different knobs govern throughput, and they must not be confused.

- **Recipients in flight.** `forEachConcurrently` in `shared/pacing.ts` runs up to four recipients of one batch at once: `EMAIL_BATCH_SEND_CONCURRENCY` for email and `SMS_SEND_CONCURRENCY` for SMS. After one recipient throws, no further recipient starts, the running ones finish, and the first error propagates as a sequential loop would.
- **Provider rate.** Provider SDK clients never retry (`maxAttempts: 1`), so a throttled call becomes a ledger retry later rather than a quick second try. Each runtime gives its processor one `createSendPacer` as `paceProviderSend`. The pacer starts at most a fixed number of calls per second, evenly spaced, and callers wait in arrival order. The rates are `SES_SENDS_PER_SECOND` (10, under SES's account limit of 14 per second) for email and `AWS_EUM_SENDS_PER_SECOND` (3, a toll-free number's default) for SMS.

The pacer is per process, so a second task of the same worker would double the account rate. Opt-out reads are not paced. The processor waits for the slot after attempted evidence is written and before the final authorization, so a paced send is authorized at the moment it leaves. A failed wait releases the claim.

## Real and drill classification

Real and drill copy must stay distinct through every boundary. A drill must never render or transmit as real.

- Workers use the exact rendered message from the batch. They do not re-render it, strip its `[INCIDENT]` or `[DRILL]` marker, or infer classification from editable text.
- Each batch and attempt carries `templateMode` and population. The attempt is checked against the batch in `parseWorkerAttemptWorkItem`, and a raw batch with a real/drill mismatch fails parsing.
- Email rendering puts the drill heading and text on a drill message and preserves `[DRILL]` in subject and body (`email-message.ts`). SMS keeps the drill body and marker exactly at the provider boundary. Push drills use the `PSD_EOC_DRILL` category rather than the incident category.
- Synthetic and drill traffic is routed to mock adapters or unroutable endpoints. Synthetic endpoints must be provably unroutable before a worker accepts them.

## Invariants to preserve

- Redelivery recovers the same `attempt.id`. A crash after a provider side effect must resolve to the original logical send through provider idempotency or a durable send ledger. An adapter without that capability stays blocked.
- A provider failure proven safe to retry completes the current attempt with truthful `failed` evidence, and the retry schedule is persisted with that completion. Ambiguity appends `unknown`.
- Provider acceptance is never recorded as `delivered` by a worker. Delivered truth comes from an authoritative provider receipt (SMS EventBridge or SES callbacks) and is never inferred from an acceptance.
- A channel's enabled flag and the endpoint's eligibility are rechecked immediately before provider I/O.
- Never log a token, address, or phone number. Never persist raw provider responses.
- Email poll loops run side by side. Separate queue messages never share an attempt, and each attempt is claimed under a lease. A receive failure in one loop fails the whole email task.
- Every SMS and SES send waits for its runtime's pacer before the final authorization, never between that check and the provider call.
- Shared worker code contains no channel provider SDK. Dev and CI adapters are mocks that fail closed.
- The Expo worker's durable provider-I/O, receipt, retry, and batch state is reached only through the bearer-authenticated `expo-push-runtime` route. A request without a valid `Bearer` credential, a lifecycle verb, a token field, or an extra field is refused before any store is opened.

## Provider readiness and activation

Provider activation is dark-launched and gated by protected settings documented in [`docs/CONFIGURATION.md`](../../docs/CONFIGURATION.md) (Expo push, direct APNs/FCM cutover, SES, SMS sections). The current readiness register in [`docs/INTEGRATIONS.md`](../../docs/INTEGRATIONS.md) lists Expo Push, Amazon SES, and AWS End User Messaging SMS as `live-verified`, and direct APNs/FCM handoff as `mocked`. Treat that register as the source of current status; this page does not repeat dated operational observations.

Provider-live validation is an external, human-run integration (see `docs/runbooks/provider-*.md`, for example [the SES runbook](../../docs/runbooks/provider-ses.md)). Automated tests and examples must stay synthetic. No worker or provider adapter may be pointed at a live provider (SES, SMS, Expo, InformaCast) in examples or tests without explicit instruction from the product owner.

## Change guidance

- **New or changed provider adapter.** Implement `AttemptIdempotentProviderAdapter`, keep SDK use inside the channel directory, add a mock, and satisfy the "Minimum channel-worker tests" list in `workers/README.md`: duplicate delivery, crash replay, retry cap to DLQ, `unknown`, and drill marker retention. Declare idempotency only if the provider or a durable ledger really provides it.
- **Changing batch or evidence shape.** Change contracts first (`notification.ts`, `email-runtime.ts`, `sms-runtime.ts`, `push-runtime.ts`), then server stores in `packages/server/lib/notify/*-runtime-store.ts` and internal routes under `packages/server/app/api/internal/`, then the workers.
- **Expo push runtime route.** Change the operation list in `packages/contracts/src/push-runtime.ts` first, then `packages/server/app/api/internal/expo-push-runtime/runtime.ts`, `packages/server/lib/notify/expo-push-runtime-store.ts`, and `workers/push/state-client.ts`. Keep `packages/server/app/api/internal/expo-push-runtime/runtime.test.ts` in step: it pins authentication before parsing, the strict operation set, the `400`/`415`/`409`/`503` mapping, and the credential rules that the worker client depends on. Run it with `bun test packages/server/app/api/internal/expo-push-runtime`.
- **Callback or receipt changes.** The signature boundary is on the server route, so changes to SNS verification belong in `workers/email/sns-signature.ts` and the server webhook route together. Receipt correlation changes must keep the message-ID rule and the unmatched-receipt deferral.
- **Email polling.** Change `workers/email/service.test.ts`, describe `email service loop`. "works on several queued batches at once" asserts that `EMAIL_WORKER_CONCURRENCY` batches are in flight together; "stops every loop and fails when one receive fails" asserts that sibling loops stop and the rejection reaches the caller.
- **Send concurrency or pacing.** Check `workers/shared/pacing.test.ts`; the "sends to several recipients of one batch at once" tests in `workers/sms/service.test.ts` and `workers/email/queue-runtime.test.ts`; and the pacing-order tests in `workers/shared/processor.test.ts` ("waits for the provider rate slot before the final authorization", "a failed rate wait releases the claim and sends nothing").
- **Narrow checks.** Run `bun test workers/<channel>` for a channel and `bun run --cwd workers typecheck`. DB-backed worker tests (`*.integration.test.ts`, including `workers/email/ses-route.integration.test.ts` and `workers/sms/sms-policy.integration.test.ts`) need the synthetic database ([verification](../testing/verification-and-testing.md)).

## Related

- [Notification pipeline](../domain/notification-pipeline.md): batch contract, delivery truth states, and send-time currency.
- [Partner audience](../domain/partner-audience.md#delivery-reaching-the-pinned-partners-at-send-time): how partner alert endpoints are resolved before a worker sees them.
- [Architecture overview](../architecture/overview.md) and [infrastructure](../operations/infrastructure.md): service topology, queues, and secrets.
- [Verification and testing](../testing/verification-and-testing.md): test suites and synthetic fixtures.
