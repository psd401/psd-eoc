---
type: Workflow
title: 'Notification pipeline: intent, outbox, dispatch, delivery truth'
description: 'How an authorized activation becomes channel messages through the transactional outbox, SQS dispatcher, delivery-router Lambda, per-channel batches, worker attempt leases and provider ledgers, delivery-evidence writeback, reconciliation, and the truth-state model (accepted, provider-accepted, delivered, unknown).'
tags: [notifications, outbox, sqs, delivery-evidence, idempotency, attempt-leases, expo-push]
openwiki:
  roles: [workflow, domain, architecture]
  change_kinds: [lifecycle, persistence, integration]
  source_paths:
    - packages/server/lib/notify/dispatcher.ts
    - packages/server/lib/notify/render.ts
    - packages/server/lib/notify/reconcile.ts
    - packages/server/lib/notify/sms-policy.ts
    - packages/server/app/api/internal/delivery-state/route.ts
    - infra/lambda/delivery-router/index.mjs
    - packages/server/db/schema/delivery.ts
  symbols: [dispatchOutbox, createSqsDispatchBatchQueue, createDrizzleOutboxDispatcherStore, resolveEmailEndpoints, DispatchBatchSchema, DeliveryTruthStateSchema, computeOutboxBackoffMilliseconds, batchHasCurrentLifecycle, EMAIL_SEND_HORIZON_MILLISECONDS]
  test_paths:
    - packages/server/lib/notify/dispatcher.test.ts
    - packages/server/lib/notify/batch-lifecycle.integration.test.ts
    - packages/server/lib/notify/email-runtime-store.integration.test.ts
    - packages/server/lib/notify/attempt-execution-store.database.test.ts
    - packages/server/app/api/internal/attempt-execution/runtime.test.ts
    - packages/server/app/api/internal/expo-push-runtime/runtime.test.ts
    - workers/shared/processor.test.ts
    - workers/shared/dispatcher-database.integration.test.ts
    - workers/shared/delivery-state-route.test.ts
    - infra/test/delivery-router-runtime.test.ts
  invariants:
    - Queue bodies are destination-free, raw DispatchBatchSchema values that repeat real/drill classification.
    - Provider acceptance, delivery and human receipt are separate facts; ambiguity is unknown.
    - The router forwards bytes unchanged and never alters authorization or classification.
    - An email activation batch stays current after its event is cleared, closed or reactivated; an SMS activation batch requires the event to still be active.
  validation_commands: [bun test packages/server/lib/notify/dispatcher.test.ts infra/test/delivery-router-runtime.test.ts]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T08:08:26.722Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-6692d71e593ede1691d02b82
    resource: repo://docs/learnings/security/2026-08-25-pause-does-not-suppress-queued-work.md
  - id: openwiki-source-39c5b1eb7f5ccde28f75001e
    resource: repo://infra/lambda/delivery-router/index.mjs
  - id: openwiki-source-f6d8d2317352d47afc2de551
    resource: repo://infra/src/stack/psd-eoc-stack.ts
  - id: openwiki-source-3b7630db88a571e4b999d342
    resource: repo://packages/contracts/src/notification.ts
  - id: openwiki-source-16feb41cd43e85899d2527be
    resource: repo://packages/server/app/api/internal/attempt-execution/runtime.test.ts
  - id: openwiki-source-66db3ef6cab62e8c225f2415
    resource: repo://packages/server/app/api/internal/attempt-execution/runtime.ts
  - id: openwiki-source-349e0e07ed9a0c5aa7638475
    resource: repo://packages/server/app/api/internal/delivery-state/route.ts
  - id: openwiki-source-4b62a05a390d7d1085da1ed0
    resource: repo://packages/server/app/api/internal/delivery-state/runtime.ts
  - id: openwiki-source-228398826d992bc11d7bd0b7
    resource: repo://packages/server/app/api/internal/expo-push-runtime/runtime.test.ts
  - id: openwiki-source-7c8a3b47001f537ee500cc8a
    resource: repo://packages/server/app/api/internal/expo-push-runtime/runtime.ts
  - id: openwiki-source-1e9afe631184b7d98e77f80d
    resource: repo://packages/server/drizzle/migrations/0000_youthful_captain_stacy.sql
  - id: openwiki-source-d85794b7dd28b47496319ae9
    resource: repo://packages/server/lib/capabilities/events.ts
  - id: openwiki-source-c62de8ef6e14bad6a04c1998
    resource: repo://packages/server/lib/notify/attempt-execution-store.database.test.ts
  - id: openwiki-source-6c1a7b56881cebb5a49b0106
    resource: repo://packages/server/lib/notify/attempt-execution-store.ts
  - id: openwiki-source-831650dad88fa7d65645bbda
    resource: repo://packages/server/lib/notify/batch-lifecycle.integration.test.ts
  - id: openwiki-source-25c19da07f7d0ee31905ed20
    resource: repo://packages/server/lib/notify/batch-lifecycle.ts
  - id: openwiki-source-75b569524aba3c11e83b0e32
    resource: repo://packages/server/lib/notify/default-templates.test.ts
  - id: openwiki-source-188864f6fc6b7a14c2642159
    resource: repo://packages/server/lib/notify/dispatcher.test.ts
  - id: openwiki-source-3fb9bd306824f157d27d6737
    resource: repo://packages/server/lib/notify/dispatcher.ts
  - id: openwiki-source-b748a32da326b791e17f7dde
    resource: repo://packages/server/lib/notify/email-runtime-store.ts
  - id: openwiki-source-e80d2e5fb0e0bb7357b6e01c
    resource: repo://packages/server/lib/notify/expo-push-runtime-store.ts
  - id: openwiki-source-1ceb29dec6ddcb3fe12e74d9
    resource: repo://packages/server/lib/notify/reconcile.ts
  - id: openwiki-source-2ad8cfe482039735e52b92b1
    resource: repo://packages/server/lib/notify/render.ts
  - id: openwiki-source-fb13e22d752b763d8be4b420
    resource: repo://packages/server/lib/notify/sms-policy.ts
  - id: openwiki-source-9b6c3a3a6678a4d6a61d06df
    resource: repo://packages/server/lib/notify/sms-runtime-store.ts
  - id: openwiki-source-08f5854502ff9143fb021c78
    resource: repo://workers/push/protocol.ts
  - id: openwiki-source-56397a0c5dccac74fcab0589
    resource: repo://workers/push/worker.test.ts
  - id: openwiki-source-85f33f0aab37556b39893fd4
    resource: repo://workers/push/worker.ts
  - id: openwiki-source-11420decdf46bae5b46e9771
    resource: repo://workers/shared/attempt-execution-client.test.ts
  - id: openwiki-source-13111da320bfbf0cefa561a5
    resource: repo://workers/shared/batch-message.test.ts
  - id: openwiki-source-b1039708d0ff5739db4cf428
    resource: repo://workers/shared/processor.test.ts
  - id: openwiki-source-9a1c6c9be23845b9efe74c23
    resource: repo://workers/shared/processor.ts
  - id: openwiki-source-b8b6537aa617a846a61f8218
    resource: repo://workers/shared/retry.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-14T08:08:26.722Z" }
---

# Notification pipeline: intent, outbox, dispatch, delivery truth

**Consult this page** when changing message rendering, outbox/dispatch behavior, queue payloads, attempt leases, provider ledgers, delivery-state writeback, reconciliation, SMS opt-out policy, or anything that reports delivery status.

```mermaid
sequenceDiagram
  participant EV as start-event / lifecycle (engine txn)
  participant OB as outbox table
  participant DP as dispatchOutbox (App Runner)
  participant DQ as delivery SQS queue
  participant RT as delivery-router Lambda
  participant CQ as email / sms / push queues
  participant W as channel worker
  participant AE as attempt-execution route
  participant API as POST /api/internal/delivery-state
  EV->>OB: notification intent + outbox row (same txn as event + audit)
  EV->>DP: post-commit poll after commit (limit 10)
  DP->>OB: claim with lease (bounded poll)
  DP->>DQ: one SendMessageBatch of destination-free DispatchBatch bodies
  DQ->>RT: batch per message
  RT->>CQ: forward bytes unchanged by channel
  CQ->>W: at-least-once delivery
  W->>AE: lookup, then claim attempt lease (fenced)
  W->>API: attempted evidence before provider I/O
  W->>AE: complete or release the lease
  W->>API: final evidence after provider outcome
  Note over W,API: retry gets a new attempt id, DLQ after cap
```

Caption: authorization happens once in the engine; everything downstream is untrusted-by-default plumbing that only appends evidence, and the worker's attempt lease is the only permission to call a provider.

## Stages and owners

1. **Intent and outbox** are written in the activation transaction ([lifecycle](event-lifecycle-and-activation.md)). Tables: `notification_intents`, `notification_intent_channels`, `outbox`, `dispatch_batches` (`packages/server/db/schema/delivery.ts`). `OutboxStatus`: `pending → processing → published | failed`.
2. **Rendering** (`lib/notify/render.ts`, `default-templates.ts`, `capabilities/notification-wording.ts`): event-type version templates per channel, `[INCIDENT]`/`[DRILL]` markers owned by the renderer, SMS length limits (`SMS_GSM_MAX_SEPTETS`, `SMS_UCS2_MAX_CODE_UNITS`). Rendering happens at preview/authorization time; workers must send the exact rendered message and never re-render. The SMS boundary re-validates the rendered message and rejects anything that is not a classified SMS fitting the one-part policy (`validateRenderedSmsMessage` in `sms-policy.ts`). Template management: [event types](event-types-and-templates.md).
3. **Audience**: `lib/roster/resolve.ts` and `lib/notify/event-audience.ts`, `event-recipients.ts` resolve recipients from the pinned immutable roster snapshot ([roster](roster-and-audience.md)). Email additionally goes through `resolveEmailEndpoints` with an endpoint-policy lock (`MAX_EMAIL_ENDPOINTS` 12,000). A live incident also carries a partner slice ([partner alert settings](partner-alert-settings.md)): a second intent and outbox in the same confirmed request, addressed to the admissions its activation preview pinned (`lib/partners/audience.ts`; see [partner audience](partner-audience.md)). Its email batch plans one address per pinned partner; push and text plan none and reach the partner's own live registrations and consent, found when the batch is sent (`lib/partners/delivery.ts`). Each runtime store routes a partner batch there instead of the roster; an admission ended or expired since activation, a handed-on device, a withdrawn consent, or a suppressed partner address is not sent to. `resolveEmailEndpoints` refuses any batch that is not rostered, so a partner slice never resolves through the roster path. Partner alert email uses the partner SES configuration set, whose events reach the same signed callback; partner account mail on that set carries no alert tags and is acknowledged without a record.
4. **Dispatch** (`lib/notify/dispatcher.ts`, capability `dispatch-outbox`): `dispatchOutbox` claims a ready row under a lease (`DEFAULT_OUTBOX_LEASE_MILLISECONDS` 30 s); queue I/O happens outside any database transaction and the result is finalized under a fence on the claim's attempt count and lease expiry. It writes all channels' batches in one SQS `SendMessageBatch` signed with container-role credentials (`createAwsContainerRoleCredentialProvider`, `signSqsSendMessageBatchRequest`, config via `DELIVERY_QUEUE_URL`), and records sanitized failure codes (`OutboxDispatcherErrorCode`). Retryable failures are rescheduled with exponential backoff from 500 ms, capped at 30 s, with deterministic per-row jitter, and become `failed` after `MAX_OUTBOX_DISPATCH_ATTEMPTS` (5). Partial and unknown queue outcomes are retryable; see [Dispatch failure and retry](#dispatch-failure-and-retry). `docs/runbooks/alarm-outbox-stuck.md` covers stuck rows.
5. **Router** (`infra/lambda/delivery-router/index.mjs`): one delivery queue → per-channel queues so one outcome covers the whole fan-out; body ≤ 256 KiB, forwarded verbatim, per-message `batchItemFailures`. Reads `<CHANNEL>_QUEUE_URL` per invocation so a missing variable retries into the DLQ.
6. **Workers** process and write back: see [channel workers](../integrations/channel-workers.md). Two worker-facing internal routes gate the provider call itself, described in [Attempt leases and provider ledgers](#attempt-leases-and-provider-ledgers): `app/api/internal/attempt-execution` for the shared lease and `app/api/internal/expo-push-runtime` for Expo's send ledger, receipts and retries. The writeback route `app/api/internal/delivery-state/route.ts` composes `ChannelAttempt` + `RecordDeliveryEvidenceInput` contracts and exposes no event mutation. Sibling internal routes also include `email-runtime`, `aws-eum-sms-runtime`, and `devices/internal/push-*`.
7. **Reconcile** (`lib/notify/reconcile.ts`, capability `reconcile-delivery-attempts`): finds attempts whose latest evidence is still `attempted` or `provider-accepted` after a stale deadline and appends `unknown` evidence for them; it never resends and never updates or deletes evidence. In this checkout the capability is only reachable through its handler and store; no infrastructure rule or app job invokes it.
8. **SMS policy** (`lib/notify/sms-policy.ts`, `sms-runtime-store.ts`): opt-out records, provider-verified opt-in, `record-sms-opt-out`. The AWS-managed STOP list is reconciled into append-only endpoint policy evidence by a 15-minute schedule (`psd-eoc-sms-opt-out-reconciliation`) that is enabled only when the AWS End User Messaging SMS worker is deployed. The staff consent that precedes a send (who agreed, which number, the disclosure shown) is owned by [staff SMS consent](sms-consent.md), with the consent UI in [mobile](../integrations/mobile-app.md) and web `/text-alerts`. The same number-keyed opt-out list also applies to a partner's own endpoint when a partner replies STOP ([partner audience](partner-audience.md#status-and-known-gaps)).

## Dispatch failure and retry

`dispatchOutbox` hands the claim's batches to the queue adapter and then checks that SQS acknowledged every batch entry. Any failure is classified by `QueuePublishError` with a `retryable` flag and a `QueueFailureOutcome`:

- `not-sent` means nothing was handed to SQS, for example a rejected batch entry or unavailable credentials.
- `partial` means SQS acknowledged some entries but not all.
- `unknown` means the handoff outcome cannot be known, for example a timeout or an unreadable response.

The outcome is carried for classification. The retry decision itself reads the `retryable` flag: a retryable failure below the attempt cap is rescheduled, and a retryable failure at the cap, or a non-retryable failure, ends the row as `failed`. Because `partial` and `unknown` are retryable, the whole batch set can be handed to SQS again under the same stable entry and batch identities. The dispatcher's own comment states that SQS may already hold those batches and that workers must deduplicate; the delivery truth and attempt identities are what make that safe.

Post-commit dispatch is the only automatic trigger in source. When an event capability produces a notification intent, the runtime calls `pollOutbox` with a limit of 10 after the transaction commits (`createOutboxDispatchHook` in `lib/capabilities/events.ts`). The hook never throws into the activation and never rolls it back. A row it misses stays `pending` and is picked up by a later activation's poll, because the poll takes every ready row in order rather than one known id. No infrastructure rule or app job in this checkout runs `pollOutbox` on a schedule, so a stranded row waits for the next activation or for an operator following the stuck-outbox runbook. The Expo runtime's stuck-outbox count (below) is a read-only sample of such rows, not a sweeper.

## Delivery truth model

`DeliveryTruthStateSchema`: `accepted`, `recorded` (pre-attempt facts on the intent) and, per attempt, `attempted`, `provider-accepted`, `delivered`, `failed`, `expired`, `unknown` (`AttemptDeliveryTruthStateSchema`). `provider-accepted` is never `delivered`; `delivered` needs the contract's provider delivery proof, and proof may accompany only `delivered` evidence; `unknown` is a first-class visible state. Evidence is append-only; `deliveryEvidence`, `endpointStatusRecords`, `smsOptOutRecords` are separate facts. Learning note: `docs/learnings/workflow/2026-08-26-reproject-delivery-truth-at-every-ingress.md`.

The worker writes evidence in a fixed order around each provider call. It first looks up retained truth for the immutable attempt, then asks the adapter for read-only recovery if one exists, then claims the attempt through the attempt-execution store, runs the send authorization, and appends `attempted` evidence before any provider I/O. It authorizes again after pacing, immediately before the adapter sends. When the provider answers, the final state is appended. A retained completed result replays read-only, and when provider sends are disabled no new attempt is claimed and no provider I/O starts (`WorkerAttemptProcessor` in `workers/shared/processor.ts`).

Retries are new attempts. In the SMS runtime store, a scheduled retry inserts a retry row keyed to the source attempt, requires the next attempt number to equal the source attempt's number plus one, and yields a new attempt id; the source attempt is never rewritten. Attempt numbers beyond the retry policy budget are refused with `RETRY_BUDGET_EXCEEDED`. The Expo runtime applies the same rule with its own expiry (see [Expo push runtime](#expo-push-runtime)).

## Attempt leases and provider ledgers

A channel worker holds no database credential. It reaches the application over HTTPS, and two internal routes are the only way it can claim, look up, complete, or release the right to call a provider. Each uses its own worker bearer credential (`PSD_EOC_ATTEMPT_EXECUTION_WORKER_TOKEN`, `PSD_EOC_EXPO_PUSH_RUNTIME_WORKER_TOKEN`) that is unrelated to any database secret.

- **Attempt execution** (`app/api/internal/attempt-execution/runtime.ts`) exposes four operations, `lookup`, `claim`, `complete` and `release`, over the `AttemptExecutionStore` in `lib/notify/attempt-execution-store.ts`. The route's header states the safety property: nothing reachable there can start, reactivate, all-clear or close an event, and nothing there sends anything. It hands out and takes back permission to make one provider call for one already-authorized attempt.
- **Expo push runtime** (`app/api/internal/expo-push-runtime/runtime.ts`) exposes a strict set of operations over `lib/notify/expo-push-runtime-store.ts`: the provider I/O ledger, receipt polls, retry scheduling and resolution, batch resolution for the worker, and a read-only stuck-outbox count.

Both routes share the same request discipline. Only `POST` is accepted (405 with `Allow: POST`). The bearer is compared in constant time before the body is read and before any store is opened, so an unauthenticated request never touches durable state. An unusable configured credential is reported as unavailable (503), not as open. The content type must be JSON, compressed bodies are refused, and bodies are bounded (32 KiB for attempt execution, 128 KiB for Expo). The request schema is strict, so extra keys and lifecycle verbs are refused rather than ignored. A store conflict returns 409 with the store's code and a generic message, because it means another worker owns the work or the caller's belief disagrees with the record. Any other failure returns 503 with no detail, so a database host or password never reaches the caller.

The attempt lease is decided by the database, not by the worker:

- `lookup` is read-only. `missing` means no record, `in-progress` means a live lease, `reclaimable` means the lease has lapsed, and `completed` carries the stored completion. `reclaimable` authorizes adapter-ledger recovery, not a provider call; only `claim` may issue a new fencing token.
- `claim` decides the first claim by a primary-key insert with `on conflict do nothing`, not by a prior read. A read-then-insert would let two first claims both see nothing and both insert. On conflict the row is locked `for update`. A fingerprint mismatch is refused, a stored completion is replayed, and a live lease returns `in-progress`.
- An expired lease is taken over under a new lease token, so the previous holder's late `complete` or `release` no longer matches and is refused.
- Time comes from `clock_timestamp()` in the database, so two workers on different machines compare leases against one clock.
- `complete` must match the attempt id, fingerprint and current lease token, otherwise it fails with `ATTEMPT_LEASE_CONFLICT`. The completion envelope is validated on write by the route and again on read, so a corrupt stored completion fails loudly with `ATTEMPT_COMPLETION_CORRUPT` instead of replaying as a plausible send result.
- `release` deletes only an uncompleted row whose token still matches. Deleting a completed row would let the same attempt be sent again, so a completed attempt cannot be released back into circulation.

```mermaid
stateDiagram-v2
  [*] --> Missing
  Missing --> Leased : claim inserts row with new token
  Leased --> Leased : claim while lease is live returns in-progress
  Leased --> Leased : claim after lease expiry takes over with new token
  Leased --> Missing : release with current token of uncompleted row
  Leased --> Completed : complete with current token
  Completed --> Completed : claim and lookup replay stored completion
```

Caption: the lease row moves between missing, leased and completed; only a completed row is terminal, and a stale holder cannot move it.

The worker side (`workers/shared/processor.ts`, `WorkerAttemptProcessor.process`) turns those answers into behavior. Its failure handling is the part that makes at-least-once SQS delivery safe:

- A `lookup` that reports `in-progress` returns an in-progress result with a retry delay and sends nothing. A `completed` lookup replays the stored evidence without provider I/O.
- An optional adapter `recover` step runs read-only before any claim, so a provider call already recorded in the adapter ledger is recovered rather than repeated. Its outcome is completed under a fresh claim.
- Sending disabled throws `PROVIDER_SEND_DISABLED` before any claim. An attempt past the retry budget throws `RETRY_BUDGET_EXCEEDED`.
- If the `attempted` evidence write throws, the lease is released and the error is rethrown, so nothing has crossed the provider boundary.
- A send authorization that is denied, before evidence or again after pacing, releases the lease and throws `PROVIDER_SEND_DISABLED`. A failed pacing wait releases the lease too.
- If the adapter throws and the error is `safe-to-retry` below the attempt cap, the processor records a `retry` completion with the next attempt number and a delay, then appends `failed` evidence. Ambiguous or terminal errors become `unknown` or `failed` final truth. An error that does not classify is normalized to `PROVIDER_OUTCOME_AMBIGUOUS`, which is `unknown`.
- A provider result that does not parse becomes `unknown` with `PROVIDER_OUTCOME_INVALID`. It is never released, because the adapter may already have crossed its side-effect boundary.
- If the final `complete` write fails after the send, the processor throws `IDEMPOTENCY_STORE_FAILED` and does not release the claim. Recovery of that attempt depends on the adapter's own idempotency keyed by the attempt id, not on a second send from this worker.

The reclaimed-lease path is tested by `attempt-execution-client.test.ts` (an expired lease is preserved as reclaimable adapter-recovery work) and by `processor.test.ts` tests such as `crash after provider side effect relies on attempt-ID provider idempotency`, `ambiguous provider side effect becomes unknown and never auto-resends`, and `malformed provider outcome becomes unknown without a blind resend`. The store rules are pinned by `attempt-execution-store.database.test.ts` (`an expired lease is taken over, and the dead holder can no longer complete`, `concurrent claims on one attempt produce exactly one holder`, `a completed attempt cannot be released back into circulation`) and the route rules by `attempt-execution/runtime.test.ts`.

## Expo push runtime

The Expo path uses the same discipline with its own ledgers in `lib/notify/expo-push-runtime-store.ts`.

- **Provider I/O ledger.** `claimProviderIo` inserts a row keyed by the attempt id with a work fingerprint and returns `execute` with a claim token. If the row already exists, it is locked and read: a different fingerprint is a `conflict`, a row with no completion is `uncertain`, and a completed row replays its completion. `completeProviderIo` requires the current claim token. Repeating an identical completion is accepted; a different completion fails with `PROVIDER_IO_COMPLETION_CONFLICT`.
- **Stable identities.** `resolveBatch` rebuilds each endpoint's first attempt from a SHA-256 digest of the batch id, endpoint id and attempt number 1, shaped as a UUID. A replayed resolution therefore names the same attempt for the same endpoint. The batch must still equal its persisted form, and the enqueue time may not precede the batch's creation. Endpoints are paged in fixed-size cursors.
- **Retries.** `scheduleRetry` is keyed to the source attempt. The next attempt number must be the source's plus one, the expiry must be the batch creation time plus one hour, and the retry time must fall before expiry. A replay with the same request returns the same next attempt; a different request is a conflict. `resolveRetry` returns `expired` after expiry, `not-before` before the retry time, `ineligible` if the endpoint is no longer in the current resolution, and otherwise `ready` with the work item.
- **Receipts.** `scheduleReceipt` binds an attempt to its Expo receipt id. If a second attempt binds the same receipt id, the unfinished polls for that receipt are marked as a reference conflict, and afterwards only the explicit `EXPO_RECEIPT_REFERENCE_CONFLICT` unknown outcome is accepted for them. `claimDueReceipts` takes polls with `skip locked` and a lease. `decideReceipt` requires the current lease and a non-terminal poll; a reschedule must advance the poll number and land after the due time but not beyond the horizon; a terminal decision is final.
- **Provider error mapping** (`workers/push/protocol.ts`, `mapExpoProviderError`). `DeviceNotRegistered` becomes `failed` with `EXPO_DEVICE_NOT_REGISTERED` and drives endpoint invalidation (`invalidationInput` in `workers/push/worker.ts`, which records the endpoint as invalid without touching the token value in the evidence). `MessageRateExceeded` is a retry. `MessageTooBig`, `MismatchSenderId` and `InvalidCredentials` are terminal failures. Any other provider error is `unknown`.
- **Stuck-outbox count.** `read-stuck-outbox-count` counts unpublished, unfailed `incident` and `drill` outbox rows for the `staff` and `partner` populations that are older than one minute. It reports; it does not sweep or send.

The route-level tests in `expo-push-runtime/runtime.test.ts` use an in-memory store. They cover authentication before body parsing or store opening (`authenticates before parsing a body or opening durable state`), the strict operation set and absence of lifecycle verbs and token fields (`rejects lifecycle verbs, token fields, extra fields, and malformed media`), and conflict and failure mapping (`maps conflicts safely and hides unexpected database failures`). No file under `lib/notify` runs the Drizzle `expo-push-runtime-store.ts` against a database, so the ledger and receipt SQL is covered only indirectly; treat changes there as needing a new database-backed test. Receipt behavior is covered by `workers/push/receipt-lifecycle.test.ts` (`writes DeviceNotRegistered evidence, then invalidates, then durably records terminal DLQ`) and `workers/push/worker.test.ts` (`records DeviceNotRegistered before token-free invalidation`).

## Send-time currency

A batch is written during activation but sent later, so its event may have moved on by the time a worker reaches it. `batchHasCurrentLifecycle` in `packages/server/lib/notify/batch-lifecycle.ts` decides whether a batch still describes the event's lifecycle. The email store calls it in `workItemIsEligible` (`email-runtime-store.ts`) and the SMS store calls it in `sms-runtime-store.ts`; a false result means the item is not sent (the store reports it as suppressed).

```mermaid
flowchart TD
  W[Queued work item for a batch] --> HZ{Email past send horizon}
  HZ -- yes --> NO[Not sent]
  HZ -- no --> P{Batch purpose}
  P -- activation --> CH{Channel}
  CH -- email --> EA[Current if event is not draft and authorization matches]
  CH -- sms --> SA[Current if event is active, not cleared or reactivated, and authorization matches]
  P -- all-clear or reactivation --> LT[Current if its transition is the latest of that kind and authorization matches]
  EA --> OK[Eligible for provider send]
  SA --> OK
  LT --> OK
```

Caption: the email horizon check (`EMAIL_SEND_HORIZON_MILLISECONDS`, 15 minutes after the batch's `createdAt`) runs before the per-purpose rules; the horizon applies only to the email store.

- **Email activation** stays current after the event is cleared, closed or reactivated, as long as the event's `activationAuthorization` still matches the batch. The database trigger `psd_eoc_guard_event_mutation` keeps that column write-once once it is set, and keeps event identity and real/drill classification immutable.
- **SMS activation** keeps the active-only rule: the event must be `active` with no `allClearAt` or `reactivatedAt` and the same authorization.
- **All-clear and reactivation batches** stay current while their referenced transition is the event's latest of that kind, under the same request and authorization. An all-clear stays current after the event is closed, because the close carries no message of its own.

Why the email rule is relaxed: during the 2026-10-15 ShakeOut drill the email worker ran up to seven minutes behind, and nine of fourteen drills ended before it reached their activation batch. The previous active-only rule suppressed those begin emails, while the begin text, begin push and all-clear email still arrived. The rule is documented in the source comment on `batchHasCurrentLifecycle`. Lifecycle changes that affect queued work are owned by [event lifecycle](event-lifecycle-and-activation.md); the email worker that drains the queue is described in [channel workers](../integrations/channel-workers.md).

Focused checks: `batch-lifecycle.integration.test.ts` (test "an email activation stays current after the event is cleared, closed or reactivated; SMS does not") and `email-runtime-store.integration.test.ts` (test "still sends an activation the worker reaches after the event was ended"). Both need the synthetic database.

## Real and drill separation

A drill and a real incident travel through the same pipeline, so their separation is carried in data rather than in code paths. The renderer derives `templateMode` from the event kind (`render.ts`: an incident is `real`, anything else is `drill`) and owns the `[DRILL]` and `[INCIDENT]` markers. The batch contract repeats the classification, and the queue body is the same batch, so the router and the attempt routes never change it. Changing a classification after activation is refused by the database guard described above.

The tests that prove the separation are: `batch-message.test.ts` (`rejects invented wrappers, fields, oversized bodies, and mode drift`), `default-templates.test.ts` (drill and real templates differ only in mode and marker), `dispatcher.test.ts` (a staff drill's subject is `[DRILL] Staff drill`), `delivery-router-runtime.test.ts` (the router forwards the body unchanged), and the drill-fixture tests in `batch-lifecycle.integration.test.ts` and `email-runtime-store.integration.test.ts`. The attempt-lease and Expo runtime routes carry no event classification of their own; they never originate a send, so a drill cannot reach a provider through them except as the batch it was already authorized as. The automated tests use synthetic targets and mock adapters, and no test in this area transmits to a real recipient.

## Invariants and gotchas

- Queue bodies carry no destinations (no token, address, or phone) and repeat real/drill classification.
- `invokeAuthorizedCapabilityHandler` is used here only at allowlisted boundaries ([capability engine](../architecture/capability-engine.md)).
- Pausing a channel does not suppress already-queued work. The SMS send path re-reads channel enablement, the phone's country, endpoint membership in the current resolution, and batch lifecycle immediately before provider I/O, and denies the send if any check fails (`docs/learnings/security/2026-08-25-pause-does-not-suppress-queued-work.md`).
- A worker must not resend an attempt on its own after an ambiguous outcome. In-progress, unknown, and lost-completion cases resolve through the lease, the adapter's idempotency keyed by the attempt id, or reconciliation, never through a blind second `send`.
- Metrics: the `metrics-collector` Lambda counts attempt states from a read-only transaction ([infrastructure](../operations/infrastructure.md)).

## Change guidance

- Changing `DispatchBatchSchema` or evidence contracts: contracts first, then `serializeDispatchQueueEntries`, `workers/shared/batch-message.ts`/`attempt.ts`, router, and each channel worker; run `bun test packages/server/lib/notify workers`. DB-backed tests (`*.integration.test.ts`, `*.database.test.ts`) need the synthetic database ([verification](../testing/verification-and-testing.md)).
- Changing an attempt-execution or Expo runtime operation: update the route schema, the store, the worker client, and both sides' tests together. Keep the route's refusal of lifecycle verbs and the 409/503 split; a new store error code must map to a generic message, not to the underlying error text.
- Never point write-capable flows at SES/SMS/Expo/InformaCast without the product owner's session approval; use mock adapters.
- Operations: `docs/runbooks/alarm-sqs-*.md`, `alarm-dlq-*.md`, `alarm-outbox-stuck.md`, and the [readiness register](../operations/configuration-and-readiness.md).
