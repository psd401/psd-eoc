---
type: Domain Concept
title: Event lifecycle, activation flow, and event room
description: The event status state machine (draft, active, all-clear, closed), the preview-then-confirm activation flow for incidents, drills and tests, the human-only boundary that keeps automation away from real incidents, sends, all-clears and closures, the post-commit outbox hand-off, and the live event room and append-only journal.
tags: [events, activation, drills, journal, state-machine, human-only]
openwiki:
  roles: [domain, workflow]
  change_kinds: [lifecycle, safety]
  source_paths:
    - packages/server/lib/events/state-machine.ts
    - packages/server/lib/capabilities/start.ts
    - packages/server/lib/capabilities/start-preview.ts
    - packages/server/lib/capabilities/events.ts
    - packages/server/lib/capabilities/event-room.ts
    - packages/server/lib/capabilities/journal.ts
    - packages/server/lib/partners/audience.ts
    - packages/contracts/src/event.ts
    - packages/contracts/src/human-only.ts
    - packages/contracts/src/capability-catalog.ts
    - packages/contracts/src/journal.ts
    - packages/server/lib/map/geometry.ts
    - packages/server/lib/map/location-map.tsx
  symbols: [EVENT_STATUS_TRANSITIONS, transitionEventStatus, startEventRegistration, createActivationPreviewRegistration, buildActivationPreview, createEventCapabilityRuntime, OutboxDispatchHook, EVENT_CLASSIFICATION_PRESENTATIONS, HUMAN_ONLY_ACTION_IDS, deriveHumanOnlyActionIds, LocationPayloadSchema, formatLocationTextEquivalent, LocationMap]
  test_paths:
    - packages/server/lib/capabilities/events.test.ts
    - packages/server/lib/capabilities/engine.test.ts
    - packages/server/lib/capabilities/records.test.ts
    - packages/server/lib/capabilities/event-room.database.test.ts
    - packages/server/app/(app)/events/[id]/journal.database.test.ts
    - packages/contracts/src/contracts.test.ts
    - packages/server/lib/notify/default-templates.test.ts
    - packages/server/lib/map/geometry.test.ts
    - packages/server/e2e/synthetic-drill-lifecycle.flow.ts
  invariants:
    - Event status moves only along EVENT_STATUS_TRANSITIONS.
    - Real and drill classification is carried by the event kind and templateMode and never inferred from text.
    - A failing outbox hand-off never fails the activation commit.
    - Automation may never start a real incident, send a real notification, issue a real all-clear, or close a real event.
  validation_commands: [bun test packages/server/lib/capabilities/events.test.ts]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:07:26.159Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-f3797d6b13bab046eabc34da
    resource: repo://packages/contracts/src/capability-catalog.ts
  - id: openwiki-source-9eefd17ac029a9f2130e1d7c
    resource: repo://packages/contracts/src/capability.ts
  - id: openwiki-source-c3b62e40d99411cb12e5c032
    resource: repo://packages/contracts/src/contracts.test.ts
  - id: openwiki-source-a4006ab2ccb729c11f8ebecb
    resource: repo://packages/contracts/src/event.ts
  - id: openwiki-source-5cc19039a2a3fd12c19a62a0
    resource: repo://packages/contracts/src/human-only.ts
  - id: openwiki-source-8302fb41316de36a144fcfb9
    resource: repo://packages/contracts/src/journal.ts
  - id: openwiki-source-95f25e2d0ea2980acce1d416
    resource: repo://packages/server/app/(app)/events/%5Bid%5D/event-room.tsx
  - id: openwiki-source-69f438440b093ae510f85c38
    resource: repo://packages/server/app/(app)/start/components/activation-confirm.tsx
  - id: openwiki-source-d9f86bf25756427b854b8eff
    resource: repo://packages/server/lib/capabilities/engine.test.ts
  - id: openwiki-source-e9ba3ba5d386919c0f0cf2bc
    resource: repo://packages/server/lib/capabilities/engine.ts
  - id: openwiki-source-0cb3fe8e0ca27da922f58f8c
    resource: repo://packages/server/lib/capabilities/event-room.database.test.ts
  - id: openwiki-source-29dd6dcf2c96174df22a5e96
    resource: repo://packages/server/lib/capabilities/event-room.ts
  - id: openwiki-source-de1bde246bafeeed5ea06e1e
    resource: repo://packages/server/lib/capabilities/events.test.ts
  - id: openwiki-source-d85794b7dd28b47496319ae9
    resource: repo://packages/server/lib/capabilities/events.ts
  - id: openwiki-source-c6a2ed6fbf57ab8ae5ebe82c
    resource: repo://packages/server/lib/capabilities/journal.ts
  - id: openwiki-source-d3c93f5302d7a8ce56a3ea3a
    resource: repo://packages/server/lib/capabilities/records.test.ts
  - id: openwiki-source-26fb5f0db60283051f179f36
    resource: repo://packages/server/lib/capabilities/records/csv.test.ts
  - id: openwiki-source-76d5637ac71baa74e9410cb0
    resource: repo://packages/server/lib/capabilities/records/pdf.test.ts
  - id: openwiki-source-8a3b42b6dec856cb824f3d62
    resource: repo://packages/server/lib/capabilities/records/snapshot.ts
  - id: openwiki-source-9622a1a44be976c82f61e1e2
    resource: repo://packages/server/lib/capabilities/start-preview.ts
  - id: openwiki-source-cf06ab967322a73b47c54af7
    resource: repo://packages/server/lib/events/state-machine.ts
  - id: openwiki-source-75b569524aba3c11e83b0e32
    resource: repo://packages/server/lib/notify/default-templates.test.ts
  - id: openwiki-source-2ad8cfe482039735e52b92b1
    resource: repo://packages/server/lib/notify/render.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:07:26.159Z" }
---

# Event lifecycle, activation, and event room

**Consult this page** for anything that starts, joins, clears, closes, reopens or reactivates an event, the start wizard (web `/start`, mobile `start`), the human-only boundary around those actions, or the live room and journal.

## Automation never does these

No agent, script, scheduled job, webhook, link preview, or test may start a real incident, send a real notification to a real person, issue a real all-clear, or close a real event. The registry is `HUMAN_ONLY_ACTION_IDS` in `packages/contracts/src/human-only.ts` (`start-real-incident`, `send-real-notification`, `all-clear`, `close-real-event`). It is enforced server-side for every invocation: the capability engine derives the required protected actions from the trusted, current event state, refuses a non-human actor on a staff-roster lifecycle action with `HUMAN_ONLY_REQUIRED`, and audits the refusal as a `human-only-rejection` ([capability engine](../architecture/capability-engine.md#human-only-actions-and-confirmation)). Synthetic targets (drills and tests on the synthetic roster) are not protected and may be driven by agents.

## State machine

`packages/server/lib/events/state-machine.ts` owns `EVENT_STATUS_TRANSITIONS`, the only table of legal lifecycle moves. `canTransitionEventStatus` and `transitionEventStatus` consult it, and an illegal move throws `EventStateTransitionError` with the safe code `EVENT_TRANSITION_NOT_ALLOWED`. The capability handlers use the same rule through `requireTransition`, and the illegal-close and illegal-join cases in `events.test.ts` return a `409 CONFLICT` with no domain write.

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> active: activate
  active --> all_clear: all-clear
  all_clear --> active: reactivate
  all_clear --> closed: close
  closed --> draft: reopen-as-correction
```

Caption: `all_clear` stands for the status string `all-clear`. Each edge is a distinct audited capability (`start-event`, `all-clear-event`, `reactivate-event`, `close-event`, `reopen-as-correction`). The `reopen-as-correction` edge does not move the closed source event; it creates a new correction event in `draft`, so the diagram's `closed --> draft` edge describes the correction record, not the source row. A `join-event` does not change status; it is allowed only while the event is `active`.

- **Reopening never rewrites history.** `reopen-as-correction` takes a `closed` event and creates a new, distinct correction event in `draft` that points back at the source (`correctionOfEventId`, `correctionReason`). The source stays closed, and both records are retained.
- **Transition evidence is append-only.** `EventTransitionSchema` (`packages/contracts/src/event.ts`) is a sequence-numbered row recording actor, invocation source, request ID, occurrence time, confirmation reference, consequence digest and targeting. Its refinements require a human actor and exactly one confirmation reference for every protected transition, and refuse a synthetic authorization on a staff transition.
- **Classification is structural.** Event kinds are `incident` (template mode `real`), `drill` and `test` (both mode `drill`). `EVENT_CLASSIFICATION_PRESENTATIONS` in `packages/contracts/src/event.ts` gives each kind one fixed label, icon and colour ("REAL INCIDENT", "DRILL — TRAINING ONLY", "TEST — NOT A REAL INCIDENT"), shared by web, mobile and templates.

## Real versus drill

Real and drill are kept apart by the classification pair and the roster population, never by the title or wording:

- `EventClassificationSchema` admits exactly three pairs: `incident`/`real`, `drill`/`drill` and `test`/`drill`. `EventTargetingSchema` adds the roster population: an incident uses the `staff` roster; a drill may use either the `staff` roster or the `synthetic` roster; a test uses only `synthetic`. `EventSchema` refuses a `test` event on the staff roster and refuses an agent-created staff incident or staff drill. The contract test `accepts only explicit kind/mode and targeting combinations` pins this, and `keeps real incidents and staff drills human-created` pins the agent refusal.
- Templates carry the same split. The renderer derives the classification marker from the event kind (`classificationFor` in `packages/server/lib/notify/render.ts`: `INCIDENT` for an incident, `DRILL` otherwise), so every drill message is prefixed with `[DRILL]` and the "TRAINING ONLY" language. `default-templates.test.ts` asserts that the drill and real catalogs "differ only in mode and marker", and that the drill push carries `DRILL` while the real one carries `INCIDENT`.
- A mismatched pair fails closed. `events.test.ts` (`fails closed on a real-versus-drill mismatch at both contract and capability boundaries`) builds a real event with a drill template and a drill event with a real template; both are rejected by `ActivationPreviewSchema`, and the capability refuses to start them with zero events, transitions, journal rows, intents, outbox rows or idempotency records written. Other consumers repeat the check: the records projection refuses a real incident inside the training capability (`records.test.ts`, `fails closed if the training capability projects a real incident`), the PDF summary refuses inconsistent classification (`records/pdf.test.ts`), the CSV rejects real-incident labels (`records/csv.test.ts`), and the drill export SQL repeats the drill-only predicates (`records/snapshot.ts`).
- Synthetic activations are recorded as `synthetic-training` authorization and never claim a human confirmation (`ActivationAuthorizationSchema`; `contracts.test.ts`, `keeps synthetic training available without a real confirmation`). A drill preview cannot carry partners (`events.test.ts`, `a drill preview cannot carry partners`), and a drill at an isolated facility is invisible to a partner (`event-room.database.test.ts`).
- The browser flow `packages/server/e2e/synthetic-drill-lifecycle.flow.ts` checks that a synthetic drill page shows "DRILL — TRAINING ONLY" and appends all-clear and close through the real capabilities.

## Activation flow

```mermaid
sequenceDiagram
  participant U as Operator (web /start or mobile start)
  participant S as start.ts create-activation-preview
  participant EV as events.ts start-event
  participant DB as PostgreSQL
  participant D as Outbox dispatch hook
  U->>S: facility, threat, kind, response detail
  S->>DB: roster snapshot, channel config, event-type version
  S-->>U: ActivationPreview (rendered copy per channel, recipients, blocking reasons, consequenceDigest)
  U->>EV: confirm (humanConfirmationId + Idempotency-Key) or join existing
  EV->>DB: one transaction: event, transition seq 1, notification intent, outbox, audit, and for a live incident that reached partners the partner slice's intent and outbox
  EV-->>U: event
  EV->>D: after commit, poll up to 10 outbox rows
  D->>D: queue to delivery SQS, errors swallowed and rows stay pending
```

Caption: the preview is a persisted, digest-bound artifact; the committed transaction owns the notification intent and outbox row, and the post-commit poll is outside it.

- **Preview.** `start.ts` (`createActivationPreviewRegistration`) and `buildActivationPreview` in `start-preview.ts` resolve the pinned immutable `RosterSnapshot`, audience, channel configuration and published event-type version, render the copy ([notification pipeline](notification-pipeline.md)), and return an `ActivationPreview` with a `consequenceDigest`, a `recipientCount`, per-channel endpoint counts and a `sendReadiness`. A preview with no recipients, no endpoints on a required channel, or a disabled required channel is returned with `sendReadiness: 'blocked'` and reason codes such as `NO_RECIPIENTS` or `NO_<CHANNEL>_ENDPOINTS`; `lib/events/blocking-reasons.ts` turns those into administrator-facing sentences. For a live incident at a facility that is not isolated, the preview also pins the admitted partners it would alert and counts them as `partnerRecipientCount` ([partner audience](partner-audience.md#planning-who-an-activation-would-alert)).
- **Preview lifetime.** A preview lives at most `ACTIVATION_PREVIEW_MAX_AGE_SECONDS` (15 minutes). At activation, `assertPreviewUsable` in `events.ts` refuses a preview whose readiness is not `ready` (a `503` "Notification delivery is not currently ready"), an expired preview, or a preview not yet current.
- **Confirmation.** A staff-targeting activation needs one single-use human confirmation whose lifetime is `HUMAN_CONFIRMATION_MAX_AGE_SECONDS` (5 minutes, `packages/contracts/src/capability.ts`) and whose consequence digest matches the reviewed preview. The transition then records `human-confirmed` authorization that pins the preview, the optional prepared activation, the confirmation, the digest and the request. A synthetic drill or test records `synthetic-training` authorization instead.
- **Active-event decision.** `StartEventInput.activeEventDecision` carries `activeEventIdsSeen`, and the operator must choose join-existing or start-new, so two people cannot silently start duplicates. The start-new path is checked against the locked active-event set and refuses if it differs from the reviewed preview (`keeps join-existing separate from an explicit start-new decision`, `rejects start-new when the locked active-event set differs from the reviewed preview`).
- **Prepared activations** (`prepare-activation`, `drizzle-prepared-activation-store.ts`, `agents/prepared-activation.ts`): an agent may prepare an activation, but a human must still review and confirm it. Consumption is recorded as `PreparedActivationConsumption`.
- **Atomic commit.** The start handler builds the event, transition 1, the journal entries (`event-created`, `event-activated`, `notification-intent-recorded`), the notification intent and outbox row, and (for a live incident that reached partners) the partner slice, then persists them in one lifecycle bundle. `events.test.ts` (`persists activation acceptance as one atomic event, transition, journal, intent, and outbox bundle`, `rolls back every staged activation record when durable persistence fails`) pins that all or nothing is written.
- **Post-commit dispatch.** `createEventCapabilityRuntimeOverStore` calls the `OutboxDispatchHook` only when a result carries a `notificationIntent`, which is true for activation, all-clear and reactivation and false for join, close and correction (`hands a started event to the delivery queue after it commits`, `does not dispatch for a capability that sends nothing`). `createOutboxDispatchHook` polls up to `POST_COMMIT_OUTBOX_DISPATCH_LIMIT` (10) rows and swallows every failure, so an operator who has been told the incident is active never sees it fail; a stranded row is picked up by the next activation or sweep ([pipeline](notification-pipeline.md)).
- **Later transitions and queued sends.** An activation batch can still be queued when the event is cleared, closed or reactivated. The email store still sends the begin email in that case because the activation authorization still matches, while the SMS store requires the event to remain active. The per-purpose rules and the 2026-10-15 ShakeOut reason are in [send-time currency](notification-pipeline.md#send-time-currency).
- **All-clear, reactivation and close.** All-clear moves `active` to `all-clear`; reactivation moves `all-clear` back to `active`; close moves `all-clear` to `closed` and writes no notification intent. All-clear and reactivation on the staff roster use a `human-confirmed-lifecycle` authorization that pins the exact protected-action set (`all-clear` and `send-real-notification` for an all-clear). The lifecycle consequence previews (`create-lifecycle-consequence-preview`, in `journal.ts`) follow the same preview, digest and confirm shape. An all-clear or reactivation copies the activation preview's partner count rather than re-resolving partners ([partner audience](partner-audience.md#confirmed-send-the-partner-slice)).
- **Confirmation phrases.** The web confirmation for an all-clear or a close must be typed exactly as `ALL CLEAR` or `CLOSE EVENT` (`EVENT_CONFIRMATION_PHRASES` in `journal.ts`). A partner is refused before a confirmation row is written.
- Routes: web `app/(app)/start/api/{preview,activate,join}`, mobile `app/api/mobile/start/{facilities,threats,preview,activate}`, REST `app/api/events*`.

## Human-only enforcement

The protected actions are not chosen by the caller. `deriveHumanOnlyActionIds` in `packages/contracts/src/capability-catalog.ts` maps each capability's safety effect and the trusted, current resolution (event kind and roster population) to the required action IDs:

| Capability | Staff roster (live) | Synthetic roster |
|---|---|---|
| `start-event` / `reactivate-event` | `send-real-notification`, plus `start-real-incident` for an incident | none |
| `all-clear-event` | `all-clear`, `send-real-notification` | none |
| `close-event` | `close-real-event` for an incident only | none |

`resolveHumanActionRequirement` also refuses any non-human actor on a staff-roster lifecycle capability, and the engine refuses it before the handler runs. `engine.test.ts` (`rejects agent and system attempts at a staff-protected action and audits the human-only boundary`) exercises an MCP agent and a scheduled system actor against `close-event` on an incident: both get `403 HUMAN_ONLY_REQUIRED`, the handler is never called, and one `human-only-rejection` audit entry names `close-real-event`. `events.test.ts` (`rejects agent and system principals across staff/real critical lifecycle actions`) runs the same refusal across start, all-clear and close.

Two consequences are easy to miss. A drill aimed at the staff roster still needs a human and a confirmation, because it reaches real people, even though its classification is `drill`. The `close-real-event` action applies only to incidents, but a staff drill close still requires a human actor because the transition schema demands one. The registry and its derivation are pinned in `contracts.test.ts` (`derives protected actions centrally from trusted current state`, `closes capability aliases and multi-action bypasses`) and in `packages/contracts/src/human-only-agent-surface.test.ts`, which checks that no agent-facing surface exposes a canonical human-only ID.

Agents reach lifecycle capabilities only for synthetic targets. The `start-event`, `all-clear-event` and `close-event` capabilities allow the agent principal in their invocation policy, `join-event` and `reopen-as-correction` are not grantable to agent keys, and the agent key allowlist omits the human-only set ([agent API and MCP](../integrations/agent-api-and-mcp.md)).

## Event room and journal

`event-room.ts` (`sync-event-room`) returns the header plus an ordered, cursor-paged projection of journal entries. Clients (web `app/(app)/events/[id]/event-room-*.ts[x]`, mobile `features/event-room`) sync by cursor and reject discontinuous sequences (`fails closed instead of skipping a discontinuous journal sequence`). The header reports `viewerManagesLifecycle`: it is `true` for the viewer who manages the event and `false` for a campus participant and for a partner, who may follow and join but not end it (`event-room.database.test.ts`, `tells a campus mate the event is theirs to follow, not to end` and `tells a partner the event is theirs to follow, not to end`).

The journal is append-only: this is a repository invariant (`AGENTS.md`: event journals are append-only, corrections are superseding entries, and history is never rewritten). Ordinary posts (`append-journal-entry`) have an input schema, `AppendJournalEntryInputSchema`, that refuses any `supersedes` value. Corrections (`correct-journal-entry`) and redactions (`redact-journal-entry`) are new entries that reference the earlier entry and sequence with `correction` or `redaction` provenance, and `buildJournalEntry` refuses a correction of a redacted or already-superseded entry and any supersession of a `system` fact. Journal posts are refused on a `draft` event, and ordinary posts are refused on a `closed` event (`assertJournalWriteState`). The read path (`projectJournalEntryForRead`) presents a redaction without destroying the source. Entry kinds: text, location, photo, system. Photos go through the [media pipeline](media-records-and-audit.md). A partner session ([partner web sign-in](partner-sign-in.md)) may follow the room, join it and post, but not start, end or correct events; the engine refuses every lifecycle capability for that session ([capability engine](../architecture/capability-engine.md#partner-sessions-and-the-allowlist)). Author display names are resolved at read time (`journal-author-names.ts`), including agent labels.

**Location entries** are journal entries of kind `location` whose `LocationPayloadSchema` (`packages/contracts/src/journal.ts`) has three explicit states: `known` (latitude, longitude, an accuracy radius in metres and an optional label), `ambiguous` (a label and reason, no coordinates) and `unknown` (a reason). Coordinates are never inferred from photo EXIF, and an ambiguous or unknown location stays a first-class fact. The web room's editor (`app/(app)/events/[id]/event-room-location.tsx`) builds a draft with `locationPayloadFromDraft`, which validates it against the same schema before submission. The map is an enhancement over a permanent text equivalent: `formatLocationTextEquivalent` (`packages/server/lib/map/geometry.ts`) always states the coordinates and accuracy and that browser GPS does not establish room-level location (`GPS_PRECISION_DISCLAIMER`). `packages/server/lib/map/location-map.tsx` (`LocationMap`) renders a `known` location on an OpenStreetMap raster style that is vendored in code (`createOsmRasterStyle`, no remote style fetch). `createLocationMapGeometry` draws the accuracy circle as a 64-segment polygon around the point. If the map fails, `LocationMapBoundary` shows "Map unavailable. The complete location text remains available." In edit mode a dragged marker reports new coordinates through `onCoordinatesChange`. Focused tests: `packages/server/lib/map/geometry.test.ts` (accuracy ring, vendored style, text equivalents for all three states), `packages/server/app/(app)/events/[id]/event-room.test.tsx`, and `packages/server/lib/capabilities/event-room.database.test.ts` (redacted location payloads are omitted from pages).

## Accessibility of activation, timeline and all-clear

Activation, the event timeline and the all-clear control are used under pressure, so they must be operable from the keyboard alone and understandable with a screen reader. The current implementation follows that rule in these ways:

- The web event-room "End event" control is a real `button` that declares `aria-haspopup="dialog"`; the all-clear confirmation is a native `dialog` labelled by its heading, Escape is routed through the dialog's cancel handler, and Escape is suppressed while a command is pending (`event-room.tsx`).
- Lifecycle, status and recovery messages sit in polite live regions (`aria-live="polite"`, `aria-atomic="true"`), and the timeline is a labelled `ol` with `aria-label="Chronological event journal"` that reports `aria-busy` while history loads.
- The start flow's consequence preview is a live region with `aria-busy` (`activation-confirm.tsx`), and the classification banner is labelled with its presentation label, so the real, drill or test status is announced.
- The mobile event-room screen assigns `accessibilityRole` to its controls. Any new step in activation, timeline or all-clear must keep these properties and must not rely on colour or an icon alone (the decorative classification icon is `aria-hidden`, and the classification is also stated in text).

Accessibility never relaxes the human-only boundary: an assistive-technology user is still a human actor, and automation may never start, all-clear or close a real event.

## Change guidance

- New transition or status: edit contracts (`EventStatusSchema`, `EventTransitionKindSchema`), `EVENT_STATUS_TRANSITIONS`, the capability registration, UI affordances and a DB enum migration; keep the `satisfies Record<EventTransitionKind, ...>` exhaustive. Never edit an applied migration.
- Anything that can alter what a real recipient receives needs a real-versus-drill test (AGENTS.md: "Prove it in tests").
- Changing the human-only set or its derivation is a safety-policy change, not a local fork: `packages/contracts/src/human-only.ts` and `deriveHumanOnlyActionIds` must move together, with `contracts.test.ts` and `engine.test.ts` updated.
- Focused tests: `events.test.ts` (transitions, human-only refusals, post-commit dispatch seam via `createEventCapabilityRuntimeOverStore`, no DB), `engine.test.ts` (human-only boundary and confirmations), `contracts.test.ts` (classification, transition provenance, synthetic authorization), `event-room.database.test.ts` and `journal.database.test.ts` (need `TEST_DATABASE_URL`, see [verification](../testing/verification-and-testing.md)). Browser flows, such as `synthetic-drill-lifecycle.flow.ts`, run only when UI or a flow changes.
- Template authoring for each event kind is in [event types and templates](event-types-and-templates.md).
- Escalate: any change to what is human-only, to confirmation lifetime, or to how drill and real are rendered.
