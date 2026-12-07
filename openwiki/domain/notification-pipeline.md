---
type: Workflow
title: 'Notification pipeline: intent, outbox, dispatch, delivery truth'
description: 'How an authorized activation becomes channel messages through the transactional outbox, SQS dispatcher, delivery-router Lambda, per-channel batches, attempts, delivery-evidence writeback and reconciliation, and the truth-state model (accepted, provider-accepted, delivered, unknown).'
tags: [notifications, outbox, sqs, delivery-evidence, idempotency]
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
    at: 2026-11-30T08:08:00.380Z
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
  - id: openwiki-source-349e0e07ed9a0c5aa7638475
    resource: repo://packages/server/app/api/internal/delivery-state/route.ts
  - id: openwiki-source-4b62a05a390d7d1085da1ed0
    resource: repo://packages/server/app/api/internal/delivery-state/runtime.ts
  - id: openwiki-source-1e9afe631184b7d98e77f80d
    resource: repo://packages/server/drizzle/migrations/0000_youthful_captain_stacy.sql
  - id: openwiki-source-d85794b7dd28b47496319ae9
    resource: repo://packages/server/lib/capabilities/events.ts
  - id: openwiki-source-831650dad88fa7d65645bbda
    resource: repo://packages/server/lib/notify/batch-lifecycle.integration.test.ts
  - id: openwiki-source-25c19da07f7d0ee31905ed20
    resource: repo://packages/server/lib/notify/batch-lifecycle.ts
  - id: openwiki-source-3fb9bd306824f157d27d6737
    resource: repo://packages/server/lib/notify/dispatcher.ts
  - id: openwiki-source-b748a32da326b791e17f7dde
    resource: repo://packages/server/lib/notify/email-runtime-store.ts
  - id: openwiki-source-1ceb29dec6ddcb3fe12e74d9
    resource: repo://packages/server/lib/notify/reconcile.ts
  - id: openwiki-source-2ad8cfe482039735e52b92b1
    resource: repo://packages/server/lib/notify/render.ts
  - id: openwiki-source-fb13e22d752b763d8be4b420
    resource: repo://packages/server/lib/notify/sms-policy.ts
  - id: openwiki-source-9b6c3a3a6678a4d6a61d06df
    resource: repo://packages/server/lib/notify/sms-runtime-store.ts
  - id: openwiki-source-9a1c6c9be23845b9efe74c23
    resource: repo://workers/shared/processor.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:07:26.159Z" }
---

# Notification pipeline: intent, outbox, dispatch, delivery truth

**Consult this page** when changing message rendering, outbox/dispatch behavior, queue payloads, delivery-state writeback, reconciliation, SMS opt-out policy, or anything that reports delivery status.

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
  W->>AE: claim attempt lease (fenced)
  W->>API: attempted evidence before provider I/O
  W->>API: final evidence after provider outcome
  Note over W,API: retry gets a new attempt id, DLQ after cap
```

Caption: authorization happens once in the engine; everything downstream is untrusted-by-default plumbing that only appends evidence.

## Stages and owners

1. **Intent and outbox** are written in the activation transaction ([lifecycle](event-lifecycle-and-activation.md)). Tables: `notification_intents`, `notification_intent_channels`, `outbox`, `dispatch_batches` (`packages/server/db/schema/delivery.ts`). `OutboxStatus`: `pending → processing → published | failed`.
2. **Rendering** (`lib/notify/render.ts`, `default-templates.ts`, `capabilities/notification-wording.ts`): event-type version templates per channel, `[INCIDENT]`/`[DRILL]` markers owned by the renderer, SMS length limits (`SMS_GSM_MAX_SEPTETS`, `SMS_UCS2_MAX_CODE_UNITS`). Rendering happens at preview/authorization time; workers must send the exact rendered message and never re-render. The SMS boundary re-validates the rendered message and rejects anything that is not a classified SMS fitting the one-part policy (`validateRenderedSmsMessage` in `sms-policy.ts`). Template management: [event types](event-types-and-templates.md).
3. **Audience**: `lib/roster/resolve.ts` and `lib/notify/event-audience.ts`, `event-recipients.ts` resolve recipients from the pinned immutable roster snapshot ([roster](roster-and-audience.md)). Email additionally goes through `resolveEmailEndpoints` with an endpoint-policy lock (`MAX_EMAIL_ENDPOINTS` 12,000). A live incident also carries a partner slice ([partner alert settings](partner-alert-settings.md)): a second intent and outbox in the same confirmed request, addressed to the admissions its activation preview pinned (`lib/partners/audience.ts`; see [partner audience](partner-audience.md)). Its email batch plans one address per pinned partner; push and text plan none and reach the partner's own live registrations and consent, found when the batch is sent (`lib/partners/delivery.ts`). Each runtime store routes a partner batch there instead of the roster; an admission ended or expired since activation, a handed-on device, a withdrawn consent, or a suppressed partner address is not sent to. `resolveEmailEndpoints` refuses any batch that is not rostered, so a partner slice never resolves through the roster path. Partner alert email uses the partner SES configuration set, whose events reach the same signed callback; partner account mail on that set carries no alert tags and is acknowledged without a record.
4. **Dispatch** (`lib/notify/dispatcher.ts`, capability `dispatch-outbox`): `dispatchOutbox` claims a ready row under a lease (`DEFAULT_OUTBOX_LEASE_MILLISECONDS` 30 s); queue I/O happens outside any database transaction and the result is finalized under a fence on the claim's attempt count and lease expiry. It writes all channels' batches in one SQS `SendMessageBatch` signed with container-role credentials (`createAwsContainerRoleCredentialProvider`, `signSqsSendMessageBatchRequest`, config via `DELIVERY_QUEUE_URL`), and records sanitized failure codes (`OutboxDispatcherErrorCode`). Retryable failures are rescheduled with exponential backoff from 500 ms, capped at 30 s, with deterministic per-row jitter, and become `failed` after `MAX_OUTBOX_DISPATCH_ATTEMPTS` (5). Partial and unknown queue outcomes are retryable; see [Dispatch failure and retry](#dispatch-failure-and-retry). `docs/runbooks/alarm-outbox-stuck.md` covers stuck rows.
5. **Router** (`infra/lambda/delivery-router/index.mjs`): one delivery queue → per-channel queues so one outcome covers the whole fan-out; body ≤ 256 KiB, forwarded verbatim, per-message `batchItemFailures`. Reads `<CHANNEL>_QUEUE_URL` per invocation so a missing variable retries into the DLQ.
6. **Workers** process and write back: see [channel workers](../integrations/channel-workers.md). The writeback route `app/api/internal/delivery-state/route.ts` composes `ChannelAttempt` + `RecordDeliveryEvidenceInput` contracts and exposes no event mutation; sibling internal routes: `attempt-execution`, `email-runtime`, `aws-eum-sms-runtime`, `expo-push-runtime`, `devices/internal/push-*`.
7. **Reconcile** (`lib/notify/reconcile.ts`, capability `reconcile-delivery-attempts`): finds attempts whose latest evidence is still `attempted` or `provider-accepted` after a stale deadline and appends `unknown` evidence for them; it never resends and never updates or deletes evidence. In this checkout the capability is only reachable through its handler and store; no infrastructure rule or app job invokes it.
8. **SMS policy** (`lib/notify/sms-policy.ts`, `sms-runtime-store.ts`): opt-out records, provider-verified opt-in, `record-sms-opt-out`. The AWS-managed STOP list is reconciled into append-only endpoint policy evidence by a 15-minute schedule (`psd-eoc-sms-opt-out-reconciliation`) that is enabled only when the AWS End User Messaging SMS worker is deployed. The staff consent that precedes a send (who agreed, which number, the disclosure shown) is owned by [staff SMS consent](sms-consent.md), with the consent UI in [mobile](../integrations/mobile-app.md) and web `/text-alerts`. The same number-keyed opt-out list also applies to a partner's own endpoint when a partner replies STOP ([partner audience](partner-audience.md#status-and-known-gaps)).

## Dispatch failure and retry

`dispatchOutbox` hands the claim's batches to the queue adapter and then checks that SQS acknowledged every batch entry. Any failure is classified by `QueuePublishError` with a `retryable` flag and a `QueueFailureOutcome`:

- `not-sent` means nothing was handed to SQS, for example a rejected batch entry or unavailable credentials.
- `partial` means SQS acknowledged some entries but not all.
- `unknown` means the handoff outcome cannot be known, for example a timeout or an unreadable response.

The outcome is carried for classification. The retry decision itself reads the `retryable` flag: a retryable failure below the attempt cap is rescheduled, and a retryable failure at the cap, or a non-retryable failure, ends the row as `failed`. Because `partial` and `unknown` are retryable, the whole batch set can be handed to SQS again under the same stable entry and batch identities. The dispatcher's own comment states that SQS may already hold those batches and that workers must deduplicate; the delivery truth and attempt identities are what make that safe.

Post-commit dispatch is the only automatic trigger in source. When an event capability produces a notification intent, the runtime calls `pollOutbox` with a limit of 10 after the transaction commits (`createOutboxDispatchHook` in `lib/capabilities/events.ts`). The hook never throws into the activation and never rolls it back. A row it misses stays `pending` and is picked up by a later activation's poll, because the poll takes every ready row in order rather than one known id. No infrastructure rule or app job in this checkout runs `pollOutbox` on a schedule, so a stranded row waits for the next activation or for an operator following the stuck-outbox runbook.

## Delivery truth model

`DeliveryTruthStateSchema`: `accepted`, `recorded` (pre-attempt facts on the intent) and, per attempt, `attempted`, `provider-accepted`, `delivered`, `failed`, `expired`, `unknown` (`AttemptDeliveryTruthStateSchema`). `provider-accepted` is never `delivered`; `delivered` needs the contract's provider delivery proof, and proof may accompany only `delivered` evidence; `unknown` is a first-class visible state. Evidence is append-only; `deliveryEvidence`, `endpointStatusRecords`, `smsOptOutRecords` are separate facts. Learning note: `docs/learnings/workflow/2026-08-26-reproject-delivery-truth-at-every-ingress.md`.

The worker writes evidence in a fixed order around each provider call. It first looks up retained truth for the immutable attempt, then asks the adapter for read-only recovery if one exists, then claims the attempt through the attempt-execution store, runs the send authorization, and appends `attempted` evidence before any provider I/O. It authorizes again after pacing, immediately before the adapter sends. When the provider answers, the final state is appended. A retained completed result replays read-only, and when provider sends are disabled no new attempt is claimed and no provider I/O starts (`WorkerAttemptProcessor` in `workers/shared/processor.ts`).

Retries are new attempts. In the SMS runtime store, a scheduled retry inserts a retry row keyed to the source attempt, requires the next attempt number to equal the source attempt's number plus one, and yields a new attempt id; the source attempt is never rewritten. Attempt numbers beyond the retry policy budget are refused with `RETRY_BUDGET_EXCEEDED`.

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

<!-- openwiki: broken internal link [../integrations/channel-workers.md#channels] heading anchor "channels" does not exist in "../integrations/channel-workers.md". Fix the href or restore the target, then delete this comment. -->
Why the email rule is relaxed: during the 2026-10-15 ShakeOut drill the email worker ran up to seven minutes behind, and nine of fourteen drills ended before it reached their activation batch. The previous active-only rule suppressed those begin emails, while the begin text, begin push and all-clear email still arrived. The rule is documented in the source comment on `batchHasCurrentLifecycle`. Lifecycle changes that affect queued work are owned by [event lifecycle](event-lifecycle-and-activation.md); the email worker that drains the queue is described in [channel workers](../integrations/channel-workers.md#channels).

Focused checks: `batch-lifecycle.integration.test.ts` (test "an email activation stays current after the event is cleared, closed or reactivated; SMS does not") and `email-runtime-store.integration.test.ts` (test "still sends an activation the worker reaches after the event was ended"). Both need the synthetic database.

## Invariants and gotchas

- Queue bodies carry no destinations (no token, address, or phone) and repeat real/drill classification.
- `invokeAuthorizedCapabilityHandler` is used here only at allowlisted boundaries ([capability engine](../architecture/capability-engine.md)).
- Pausing a channel does not suppress already-queued work. The SMS send path re-reads channel enablement, the phone's country, endpoint membership in the current resolution, and batch lifecycle immediately before provider I/O, and denies the send if any check fails (`docs/learnings/security/2026-08-25-pause-does-not-suppress-queued-work.md`).
- Metrics: the `metrics-collector` Lambda counts attempt states from a read-only transaction ([infrastructure](../operations/infrastructure.md)).

## Change guidance

- Changing `DispatchBatchSchema` or evidence contracts: contracts first, then `serializeDispatchQueueEntries`, `workers/shared/batch-message.ts`/`attempt.ts`, router, and each channel worker; run `bun test packages/server/lib/notify workers`. DB-backed tests (`*.integration.test.ts`, `*.database.test.ts`) need the synthetic database ([verification](../testing/verification-and-testing.md)).
- Never point write-capable flows at SES/SMS/Expo/InformaCast without the product owner's session approval; use mock adapters.
- Operations: `docs/runbooks/alarm-sqs-*.md`, `alarm-dlq-*.md`, `alarm-outbox-stuck.md`, and the [readiness register](../operations/configuration-and-readiness.md).
