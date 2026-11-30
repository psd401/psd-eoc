---
type: Domain Concept
title: Event types, message templates, drafts, and rendering
description: How response types (event types) carry immutable versioned message templates for push, email, and SMS; how renderTemplateSet fixes the INCIDENT/DRILL marker outside editable wording; the draft-then-publish workflow with discard and last-saver publish rules; and where the admin Responses page, default wording, and publish script live.
tags: [event-types, templates, rendering, drafts, real-vs-drill, sms]
openwiki:
  roles: [domain, workflow]
  change_kinds: [templates, rendering, draft-workflow]
  source_paths:
    - packages/contracts/src/event-type.ts
    - packages/contracts/src/capability-catalog.ts
    - packages/contracts/src/agent-key-grants.ts
    - packages/server/lib/capabilities/event-types.ts
    - packages/server/lib/capabilities/notification-wording.ts
    - packages/server/lib/agents/event-types.ts
    - packages/server/lib/notify/render.ts
    - packages/server/lib/notify/default-templates.ts
    - packages/server/db/schema/event-types.ts
    - packages/server/app/(admin)/event-types/manage/event-type-admin.tsx
    - packages/server/scripts/operations/publish-message-templates.ts
  symbols: [EventTypeSchema, EventTypeVersionSchema, MessageTemplateSetSchema, MessageTemplateCatalogSchema, TemplateVariableSchema, RenderedMessageSchema, renderTemplateSet, renderMessageTemplate, measureSmsLength, assertApprovedEventTypeName, executePublishEventTypeVersionCapability, executeDiscardEventTypeDraftCapability, DrizzleEventTypeStore, defaultMessageTemplateCatalog, publishDefaultMessageTemplates]
  test_paths:
    - packages/contracts/src/event-type-review.test.ts
    - packages/server/lib/agents/event-types.test.ts
    - packages/server/lib/agents/event-types.integration.test.ts
    - packages/server/lib/notify/default-templates.test.ts
    - packages/server/lib/capabilities/notification-wording.test.ts
    - packages/server/app/(admin)/event-types/event-types.database.test.ts
  invariants:
    - The classification marker ([INCIDENT] or [DRILL]) is placed by the renderer outside administrator-editable wording and cannot be edited away or spoofed with look-alike characters.
    - A published event-type version is immutable and bound to one exact draft revision.
    - Only the actor who last saved a draft may publish it; a discarded draft is readable but neither editable nor publishable.
    - Template variables are a closed vocabulary; lifecycle-only variables are refused in activation wording.
  validation_commands:
    - bun test packages/server/lib/notify packages/contracts/src/event-type-review.test.ts
verified:
  - by: openwiki/0.9.0
    at: 2026-11-30T08:08:00.380Z
sources:
  - id: openwiki-source-6db1b185bfd682e4af450910
    resource: repo://packages/contracts/src/agent-key-grants.test.ts
  - id: openwiki-source-f3797d6b13bab046eabc34da
    resource: repo://packages/contracts/src/capability-catalog.ts
  - id: openwiki-source-5ad80b48c39203a7d829bf0b
    resource: repo://packages/contracts/src/event-type-review.test.ts
  - id: openwiki-source-920db8ff90df839575b7c11b
    resource: repo://packages/contracts/src/event-type.ts
  - id: openwiki-source-beb1ddb3d7ddbfcbe5bad42e
    resource: repo://packages/server/app/(admin)/event-types/manage/event-type-admin.tsx
  - id: openwiki-source-7fcbe6388afaf67b3f2ab113
    resource: repo://packages/server/db/schema/event-types.ts
  - id: openwiki-source-61244cb470d6c1c7d06b35b8
    resource: repo://packages/server/lib/agents/event-types.test.ts
  - id: openwiki-source-3770c3ba5828c3ca98f6bff4
    resource: repo://packages/server/lib/agents/event-types.ts
  - id: openwiki-source-1b505020d602effed7301692
    resource: repo://packages/server/lib/capabilities/event-types.ts
  - id: openwiki-source-75b569524aba3c11e83b0e32
    resource: repo://packages/server/lib/notify/default-templates.test.ts
  - id: openwiki-source-e823929bede70edcbc6daaa1
    resource: repo://packages/server/lib/notify/default-templates.ts
  - id: openwiki-source-2ad8cfe482039735e52b92b1
    resource: repo://packages/server/lib/notify/render.ts
  - id: openwiki-source-f2a136c36c23f2175103d89d
    resource: repo://packages/server/scripts/operations/publish-message-templates.ts
generated: { by: "openwiki/0.9.0", at: "2026-11-30T08:08:00.380Z" }
---

# Event types, message templates, drafts, and rendering

An **event type** is what operators call a *response* (lockdown, evacuation, …). Each has immutable, versioned **template sets** per `(mode, purpose)` — real vs. drill, and `activation` / `all-clear` / `reactivation` — containing push, email and SMS copy. When [an event starts](event-lifecycle-and-activation.md), the preview binds an `eventTypeVersion`; the [notification pipeline](notification-pipeline.md) renders it per recipient batch. Real/drill separation lives here as in everything else ([architecture overview](../architecture/overview.md)). Event types also carry a `familyKey` (for example `lockdown`) that groups the real and drill identities of one response; administrators name response families, not individual types, when they choose which responses alert partners ([partner alert settings](partner-alert-settings.md)).

**Consult this page when** changing template variables or rendering, SMS length handling, the draft/publish workflow, the Responses admin page, or default wording.

Tenant- and district-specific wording is administrator data stored per event-type version, not source. The literals in `default-templates.ts` are the product starting wording only; site names, district names, and time zones are configuration (see [configuration](../operations/configuration-and-readiness.md)).

## Contracts (`packages/contracts/src/event-type.ts`)

- Vocabulary: `EventKindSchema` (`incident|drill|test`), `TemplateModeSchema` (`real|drill`; a `test` event renders in drill mode), `NotificationChannelSchema` (`push|email|sms`), `NotificationPurposeSchema` (`activation|all-clear|reactivation`).
- An **event type identity** (`EventTypeSchema`) is stable and carries its `templateMode`, `familyKey`, and `requiresDetail` (true for a response such as "Other" that the operator must describe). Real and drill variants are separate identities, so the mode cannot change in place. Wording, name, and availability changes create a later **version** (`EventTypeVersionSchema`); historical events pin their version.
- `TemplateVariableSchema`: `site`, `eventType`, `threat`, `startTime`, `initiator` (every purpose; `ACTIVATION_TEMPLATE_VARIABLES`) plus `updatedBy` and `updatedAt` (all-clear and reactivation only; `LIFECYCLE_TEMPLATE_VARIABLES`). Tokens are the exact `{{name}}` syntax in `TemplateTokenSchema`. New variables need a contracts revision so every channel stays consistent.
- Per-channel wording: `PushMessageTemplateSchema` (title ≤ 120, body ≤ 500), `EmailMessageTemplateSchema` (subject ≤ 200, plain `textBody` ≤ 10 000; raw administrator HTML is never stored), `SmsMessageTemplateSchema` (body ≤ 1 000). Each carries a `classificationMarker` that must equal `INCIDENT` for real and `DRILL` for drill.
- `MessageTemplateSetSchema` is one purpose's push/email/sms set and must agree on mode and purpose. `MessageTemplateCatalogSchema` is the complete catalog for one version: all three purposes, one mode throughout. A lifecycle send selects its own purpose entry and never silently reuses activation wording.
- Visible text is rejected when it contains bidi, zero-width, or unsafe control characters, is not NFC-normalized, or contains a `{{…}}` token outside `TemplateTokenSchema` or a malformed token.
- `RenderedMessageSchema` is the exact payload handed to workers. Every visible field must begin with the renderer's `[INCIDENT]` or `[DRILL]` marker and must not contain the opposite marker; a mismatch between event kind, template mode, and marker is rejected.
- `EventTypeVersionSchema` requires publication provenance that matches the author: a human author needs `human-admin` approval by that same user, an agent author needs `agent-configuration` provenance naming that agent and key, and a system author is limited to the `database-seed` service publishing version 1 with `repository-seed` approval. `EventTypeVersionDraftSchema` holds the unpublished proposal, whose `draftRevision` is a 64-hex digest.

## Rendering (`packages/server/lib/notify/render.ts`)

`renderTemplateSet` renders exactly one push, email, and SMS payload from a catalog set; `renderMessageTemplate` renders one channel. Rendering substitutes trusted structured values and never lets editable wording alter the frame.

- **Marker and state lead.** The renderer derives the classification from the event kind (`incident` → real/`INCIDENT`; `drill` and `test` → drill/`DRILL`) and prepends `[INCIDENT] ` or `[DRILL] ` to every visible field, followed by a state lead: `ALL CLEAR: ` for all-clear, `REACTIVATED: ` for reactivation, and nothing for activation. A `test` event gets `TEST - NOT A REAL INCIDENT: ` (or `TEST - NOT A REAL INCIDENT - ` plus the state lead). The frame has no suffix; configurable wording occupies the interior only.
- **Reserved markers in wording.** Configured values and editable wording are refused if they contain `[INCIDENT]` or `[DRILL]`, including TR39-confusable look-alikes (`RESERVED_MARKER_CONFUSABLE_CODE_POINTS`, matched by a mark-insensitive skeleton). When an interpolated value would produce such a marker, the renderer substitutes safe fallbacks (for example "Recorded site", "Configured response") and re-checks; only if the recovered text is still unsafe does it fail.
- **Legacy leads.** Wording written before the renderer owned the lead may open with a classification phrase (`REAL INCIDENT`, `TRAINING ONLY`) or the purpose word itself (`ACTIVATION:`, `ACTIVATION at`); those leads are stripped before the frame is applied so the message does not repeat itself. A bare purpose word is dropped only in those legacy shapes.
- **Variables.** Activation values are always present. `updatedBy` and `updatedAt` are passed only for lifecycle notifications; a template naming them without a lifecycle action fails with `INVALID_VARIABLE`. `startTime` and `updatedAt` are formatted in the fixed `America/Los_Angeles` display zone by `formatNotificationStartTime`. `assertApprovedEventTypeName` bounds an event-type name to 160 code units with the same safe-text rules.
- **Field limits and truncation.** Push title is limited to 120 and body to 500; email subject to 200 and body to 10 000. When a complete field exceeds its limit, only the editable interior is cut at a grapheme boundary (preferring a word boundary when one is late enough) and `...` is appended. The marker prefix is never removed.
- **SMS.** `measureSmsLength` models AWS segmentation without sending: GSM-7 (160 septets for one part, 153 per part afterwards; extension characters count two) or UCS-2 (70 code units for one part, 67 per part afterwards). A single non-GSM character switches the whole message to UCS-2, which is why default wording stays in GSM-7 characters. `frameSmsBody` keeps the complete frame in one part by truncating the body interior. Provider ceilings are `SMS_GSM_MAX_SEPTETS` (1 530) and `SMS_UCS2_MAX_CODE_UNITS` (630).
- `lib/capabilities/notification-wording.ts` (`loadMessageTemplateSet`) loads one purpose's stored set for a version and returns `null` when the version is missing, is of another mode, or lacks any channel row; the caller treats that as an incomplete catalog.

## Draft → review → publish

```mermaid
stateDiagram-v2
  [*] --> Draft: create-event-type-draft (human or agent)
  Draft --> Draft: update-event-type-draft (new revision)
  Draft --> Published: publish-event-type-version (last saver only)
  Draft --> Discarded: discard-event-type-draft (human only)
  Discarded --> [*]
  Published --> [*]
```

Caption: a draft's lifecycle. Published versions are immutable; discarded drafts stay on record and are never rewritten.

1. **Drafts.** Humans and agents create and revise unpublished drafts. Every create or update appends a revision to the draft ledger: an idempotency record whose result reference names the draft and its new `draftRevision`, chained to the previous revision. `calculateDraftRevision` digests the draft content plus the previous revision, so the revision is an opaque optimistic-concurrency token. Storage lives in `eventTypeVersionDrafts` and `eventTypeDraftTemplates` (`DrizzleEventTypeStore`, `lib/capabilities/event-types.ts`).
2. **Exact-revision publish.** `publish-event-type-version` checks the caller's `expectedDraftRevision` against the ledger head, refuses a draft that has been discarded, and requires that the actor is the one who last saved the draft (`digest(currentDraft.draftedBy) === digest(actor)`); otherwise it fails with `CONFLICT` ("Only the actor who last saved this draft can publish it."). It also requires the draft's `baseVersionId` to still be the latest version, so a stale draft cannot silently supersede a newer one. On success it inserts a new immutable version numbered one higher, with `supersedesVersionId` set to the base and a publication authorization whose reference embeds the draft id and revision. A repeated publish of the same revision returns the version already created (idempotent replay).
3. **Who may publish.** The capability is catalog-admitted for human and agent principals on web, mobile, `agent-rest`, and `mcp` (`humanAgentInvocationPolicy`), but it is withheld from every agent key grant (`WITHHELD_DEPLOYED_IDS` in `agent-key-grants.ts`). In practice publication is a human action; an agent may draft and revise but cannot publish through a granted key. Agent mutations run through `AtomicAgentEventTypeStore`, which commits each mutation only together with its success audit record.
4. **Approve and publish in the UI.** The Responses admin page (`app/(admin)/event-types/manage/event-type-admin.tsx`) offers "Approve and publish as new version" when the reviewer is not the last saver. It first issues `update-draft` with the reviewed content under the reviewer, which takes over authorship, and then publishes. Its publish button is disabled until all three channel previews of the reviewed wording have rendered.
5. **Review of unpublished drafts.** `list-event-type-drafts` and `discard-event-type-draft` are human-only on web and mobile (`humanInteractiveInvocationPolicy`), are not agent-grantable, and the agent store refuses both with `FORBIDDEN` even if a transport forgot the policy (`event-type-review.test.ts`, `agents/event-types.ts`). The list hides drafts that have been discarded or already published, resolves each author (for an agent: agent display name plus key label and prefix), and the admin page shows the base version beside the reviewed draft.
6. **Discard.** `discard-event-type-draft` appends a discard record that names the exact revision withdrawn; no draft row or ledger entry is deleted or rewritten (`0058_event_type_draft_discard.sql`). A discarded draft remains readable but any later update or publish fails with `CONFLICT` ("This draft was discarded by a reviewer and can no longer be edited or published."). A published draft cannot be discarded, and a second discard fails.
7. **Preview.** `preview-event-type-rendering` renders the three channels from `EVENT_TYPE_PREVIEW_VARIABLES` sample values, so editors and agents see rendered output without sending anything.
8. **Default wording publish script.** `packages/server/scripts/operations/publish-message-templates.ts` (`publishDefaultMessageTemplates`) publishes the default catalog as a superseding version of each response type whose current version differs in wording. Name, description, and enabled state carry over, the version number increases by one, and the approving administrator must be an enabled admin on record; that user is recorded as both author and approver under the approval reference `psd-eoc-2026-09-09-notification-wording` by default. Types already carrying the default wording are reported as unchanged, so re-running is idempotent. Because a system actor may publish only the reviewed initial seed, this script is the only way the default wording reaches existing types; check it before changing defaults.

## Default wording (`lib/notify/default-templates.ts`)

`defaultMessageTemplateCatalog(mode)` builds the complete catalog for one mode from a single wording table per purpose. Only the marker differs between real and drill. The wording names the response and school first, then who acted and when, then the threat, then where to look. The default SMS wording stays in GSM-7 characters and fits one part for ordinary names; the test `default-templates.test.ts` checks both the rendered output and the one-part property, and that a long name truncates only the tail with `...`. `templateCatalogWording` compares only the administrator-editable fields and is what the publish script uses to detect unchanged types.

Defaults apply only to response types without an administrator version of their own; changing them does not retroactively change published versions.

## Data

`eventTypes`, `eventTypeVersions`, `eventTypeTemplates`, `eventTypeVersionDrafts`, `eventTypeDraftTemplates`, `channelConfigurations` (per-channel enablement, which also gates [channel workers](../integrations/channel-workers.md)) — see [data model](data-model.md). Migrations are append-only; the draft-discard fact arrived as `0058_event_type_draft_discard.sql`.

## Change recipes

- **Add a template variable**: add to `TemplateVariableSchema`, `TemplateTokenSchema`, and the activation or lifecycle list in contracts → supply the value in `render.ts` and `notification-wording.ts`, and in `EVENT_TYPE_PREVIEW_VARIABLES` → update defaults and the admin editor's help text if any → tests in `default-templates.test.ts`, `notification-wording.test.ts`, render-related tests, and contracts tests. Check every channel's limits.
- **Change default wording**: `default-templates.ts` only affects types without an administrator version; confirm the SMS stays within one 160-character part for ordinary names and stays in GSM-7 characters (test in `default-templates.test.ts`).
- **Change draft/publish rules**: keep last-saver publish, exact-revision binding, base-version checks, and the human-only review gating; update `capability-catalog.ts` policies and `agent-key-grants.ts` together if an agent surface moves ([capability engine](../architecture/capability-engine.md)). Tests: `lib/agents/event-types*.test.ts`, `contracts/src/event-type-review.test.ts`, `(admin)/event-types/event-types.database.test.ts` (needs DB).
- Never edit an applied migration; add a new one for schema changes.
