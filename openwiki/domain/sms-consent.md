---
type: Domain Concept
title: Staff SMS consent and text alerts
description: How a staff member gives, supersedes and withdraws affirmative consent to receive emergency SMS, the disclosure they agree to, the web /text-alerts page and mobile screen that drive it, and how a consent change reaches the next roster snapshot and delivery.
tags: [sms, consent, text-alerts, roster, compliance]
openwiki:
  roles: [domain, integration]
  change_kinds: [consent, public-api, persistence]
  source_paths:
    - packages/server/lib/capabilities/sms-consent.ts
    - packages/server/app/api/sms-consent/_lib/http.ts
    - packages/server/app/(app)/text-alerts/action-handlers.ts
    - packages/mobile/src/features/sms-consent/api.ts
    - packages/contracts/src/identity.ts
    - packages/server/db/schema/identity.ts
  symbols: [executeSmsConsentCapability, recordSmsConsentWithDatabase, withRosterPublishOnConsentChange, smsConsentDisclosure, SMS_CONSENT_DISCLOSURE_VERSION, RecordSmsConsentInputSchema, SmsConsentStateSchema, handleRecordSmsConsentAction, normalizeNorthAmericanMobileNumber]
  test_paths:
    - packages/server/lib/capabilities/sms-consent.test.ts
    - packages/contracts/src/sms-consent.test.ts
    - packages/server/app/(app)/text-alerts/action-handlers.test.ts
    - packages/server/app/(app)/text-alerts/text-alerts-view.test.ts
    - packages/mobile/src/features/sms-consent/model.test.ts
    - packages/server/lib/roster/groups-sync.integration.test.ts
  invariants:
    - A staff member has at most one live consent; a new number supersedes the previous consent instead of adding a second live one.
    - Withdrawal sets withdrawnAt and keeps the row as evidence; the number is never echoed in a receipt, a result reference or a log field.
    - Only a literal agreement (agreed: true, an explicitly ticked box) records consent, and only an authenticated human can give, read or withdraw it.
    - A consent change publishes a roster snapshot after commit; a failed or refused publication never fails the consent request.
  validation_commands: [bun test packages/server/lib/capabilities/sms-consent.test.ts]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:07:26.159Z
sources:
  - id: openwiki-source-f3797d6b13bab046eabc34da
    resource: repo://packages/contracts/src/capability-catalog.ts
  - id: openwiki-source-2e2e61ff686b57a758665bb3
    resource: repo://packages/contracts/src/identity.ts
  - id: openwiki-source-bf21987539ac49cb1fedff1d
    resource: repo://packages/contracts/src/partner-capabilities.ts
  - id: openwiki-source-68d0c12f68797a072635a73f
    resource: repo://packages/contracts/src/sms-consent.test.ts
  - id: openwiki-source-be3f2b60bd3c11b4374a4c48
    resource: repo://packages/mobile/src/features/sms-consent/api.ts
  - id: openwiki-source-bdd66b2eab4fd7f687b471c2
    resource: repo://packages/mobile/src/features/sms-consent/model.ts
  - id: openwiki-source-225f9f7baccf5b7deb43c8fd
    resource: repo://packages/mobile/src/features/sms-consent/sms-consent-screen.tsx
  - id: openwiki-source-303bdc60f7b81cd92b4e265d
    resource: repo://packages/server/app/(app)/text-alerts/action-handlers.ts
  - id: openwiki-source-4d7f81f8e3cb055a623ab8e7
    resource: repo://packages/server/app/(app)/text-alerts/actions.ts
  - id: openwiki-source-b4437876594ceb7d1ec0ca62
    resource: repo://packages/server/app/(app)/text-alerts/page.tsx
  - id: openwiki-source-8e3d70122f4fa69a3cd52c9e
    resource: repo://packages/server/app/api/sms-consent/_lib/http.ts
  - id: openwiki-source-f0520d4915da8687e2068e64
    resource: repo://packages/server/app/api/sms-consent/route.ts
  - id: openwiki-source-7c09ae3d4704c467f779486b
    resource: repo://packages/server/app/api/sms-consent/withdraw/route.ts
  - id: openwiki-source-86c57c42c73b1e4d4fe39598
    resource: repo://packages/server/db/schema/identity.ts
  - id: openwiki-source-9bb0975a0b0553c2d54b4bad
    resource: repo://packages/server/drizzle/migrations/0048_staff_sms_consent.sql
  - id: openwiki-source-f1086b7673843e16a47948be
    resource: repo://packages/server/lib/capabilities/sms-consent.test.ts
  - id: openwiki-source-788d80fca2699134e17a8ca3
    resource: repo://packages/server/lib/capabilities/sms-consent.ts
  - id: openwiki-source-4d932c445f2854448f2dfcdc
    resource: repo://packages/server/lib/http/human-route.ts
  - id: openwiki-source-fb13e22d752b763d8be4b420
    resource: repo://packages/server/lib/notify/sms-policy.ts
  - id: openwiki-source-76996effbf5562a3e5ea890f
    resource: repo://packages/server/lib/partners/access.ts
  - id: openwiki-source-74670995e455da61fbfc0c35
    resource: repo://packages/server/lib/partners/delivery.ts
  - id: openwiki-source-12adf15f2725c1d697942e6a
    resource: repo://packages/server/lib/roster/groups-sync.ts
  - id: openwiki-source-68e1d21d4e73e90e96792eed
    resource: repo://packages/server/lib/roster/scheduled-publish.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:07:26.159Z" }
---

# Staff SMS consent and text alerts

**Consult this page** for anything that asks a staff member to agree to emergency texts, changes the consent disclosure, touches the `/text-alerts` page or the mobile SMS consent screen, or changes how a consented number reaches the roster and delivery. The delivery side of SMS (opt-outs, provider verification, retries) is in [notification pipeline](notification-pipeline.md); this page owns only the staff member's consent.

## Model

Each consent is one row in `staff_sms_consents` (`packages/server/db/schema/identity.ts`). A row records the staff user, the E.164 number, the disclosure version the person was shown, the invocation source, the consent time and an optional withdrawal time. A staff member may have many rows over time, but the table enforces these rules, which the code relies on:

- one live row per user, through the partial unique index `staff_sms_consents_one_live_per_user_uq` (live means `withdrawnAt is null`);
- a supersession chain: a new row points back at the consent it replaced through a unique `supersedes_consent_id` foreign key;
- a `disclosure_version` on every row, plus check constraints on the E.164 number and the date-shaped version, so a later carrier question gets the wording that person actually saw.

The rows are append-only at the database, not only by convention. Migration `0048_staff_sms_consent.sql` grants the application role `SELECT`, column-scoped `INSERT`, and `UPDATE` on `withdrawn_at` alone, and grants no `DELETE`. The trigger `staff_sms_consents_append_only` raises on any `DELETE`, and on any `UPDATE` that changes a column other than setting `withdrawn_at` once, so a withdrawn consent never becomes live again.

`SMS_CONSENT_DISCLOSURE_VERSION` (`packages/contracts/src/identity.ts`) is the version shown today, `2026-09-04`. Rows store only that version string, not the wording. The server does not compare a submitted version with the current constant: the record contract accepts any value in the date-shaped format and records what the device rendered. The text behind an older version therefore lives only in the repository history of the disclosure builder, so any change to the wording must bump the version in the same change.

```mermaid
stateDiagram-v2
  [*] --> none
  none --> consented: record-sms-consent
  consented --> consented: record-sms-consent with a new number (old row withdrawn, new row supersedes it)
  consented --> none: withdraw-sms-consent
```

Caption: the diagram shows a user's live state. "consented" and "none" describe the live row; withdrawn rows stay in the table as evidence and are never deleted.

## Contracts and number handling

The contracts in `packages/contracts/src/identity.ts` are the source of truth for shape and validation:

- `RecordSmsConsentInputSchema` requires a `+` E.164 number, a date-shaped disclosure version, and `agreed: z.literal(true)`. A default-checked box or an absent flag cannot produce a valid input.
- `SmsConsentReceiptSchema` returns the consent id, disclosure version, status and recorded time. It has no number.
- `SmsConsentStateSchema` returns either `none` or `consented` with only the last four digits, the recorded version and the consent time.
- `normalizeNorthAmericanMobileNumber` turns typed NANP input (spaces, dots, parentheses, a leading `1`) into one E.164 form, and accepts already-E.164 input. It refuses a mistyped foreign `+` number and a bare non-NANP number rather than guessing a country. Web and mobile both call it, so they cannot disagree about the stored spelling.

## Capabilities and the public surface

`packages/server/lib/capabilities/sms-consent.ts` registers three capabilities on the shared engine ([capability engine](../architecture/capability-engine.md)). The catalog entries in `packages/contracts/src/capability-catalog.ts` mark the two mutations and the read with the human-interactive invocation policy and no human-confirmation step: the agreement itself is the affirmative act.

| Capability | Behavior | Notes |
| --- | --- | --- |
| `read-my-sms-consent` | Returns the caller's state plus the current disclosure, as one view | Reads only the caller's own live row; the whole number is never returned |
| `record-sms-consent` | Locks the caller's live row if there is one, withdraws it, inserts the new row pointing at it | One transaction. Replays by the reference `sms-consent:<id>`; the number is absent from that reference |
| `withdraw-sms-consent` | Sets `withdrawnAt` on the caller's live row | Replays by `sms-consent-withdrawal:<id>`; with no live consent it is refused as not found (404), not reported as success |

Every handler calls `requireHuman`, so an agent-actor invocation is refused with 403. Replays are scoped to the caller as well, so a guessed reference cannot read another person's consent. The partner allowlist in `packages/contracts/src/partner-capabilities.ts` includes all three IDs, so a partner-agency session, which is a human session, can give and withdraw its own text consent through the same capabilities.

Three entry points reach the same capabilities:

- **Web `/text-alerts`**: `app/(app)/text-alerts/page.tsx` renders the read view and passes the current disclosure version into a hidden form field. `actions.ts` resolves the web session from its cookie, redirecting to sign-in when it is missing, and runs the capabilities through `executeSmsConsentForSession`. `action-handlers.ts` treats only a submitted `agreed=yes` as consent, normalizes the typed number, and never echoes the submitted number back to the browser. Each attempt, successful or not, gets a fresh idempotency key, and revalidation after a write is best effort.
- **REST**: `app/api/sms-consent/route.ts` serves `GET` (read) and `POST` (record), and `app/api/sms-consent/withdraw/route.ts` serves `POST` (withdraw). They delegate to `_lib/http.ts`, which uses the shared human-route parser in `packages/server/lib/http/human-route.ts`. Mutations require a JSON content type, a body under 2 KiB, and an `Idempotency-Key` header. The withdraw body must be a JSON object (`{}`), so a bare navigation cannot withdraw consent. The read refuses query parameters, and error bodies never echo the request.
- **Mobile**: `packages/mobile/src/features/sms-consent/api.ts` calls the same two paths. It sends the disclosure version the screen actually rendered, `agreed: true`, and a fresh idempotency key. The pure model in `features/sms-consent/model.ts` blocks an unticked box and an unusable number before any request, and its summary shows only the last four digits. The [mobile app](../integrations/mobile-app.md) page covers the screen; this page owns the rules it must satisfy.

## Disclosure

`smsConsentDisclosure` (`packages/contracts/src/identity.ts`) builds the disclosure from four tenant facts: the organization name, privacy policy URL, support email and support phone. The `read-my-sms-consent` handler reads those facts from `packages/server/lib/config/deployment.ts` at request time, and the view carries the disclosure with the consent state, so web and mobile render one source.

The terms state who sends the texts, the purpose (emergency activations, drills and delivery tests, never marketing), that frequency varies, that rates may apply, how to stop (`STOP`) and resume (`START` or `UNSTOP`, which the carrier owns), how to get help, and that the number is not sold or shared for marketing. The agreement label names the sender and the number. None of the district identity is a literal in source.

## Roster and delivery consequences

- **Publish after commit.** `withRosterPublishOnConsentChange` wraps the runtime. After a successful `record-sms-consent` or `withdraw-sms-consent`, it calls `publishScheduledRosterSnapshot` with `smsConsentRosterPublishIdempotencyKey` (`packages/server/lib/roster/scheduled-publish.ts`), keyed by the status and consent id. Reads publish nothing, and a consent that fails to record publishes nothing. The publication opens its own transaction, so it cannot share the consent transaction. A failed publication is logged as `sms-consent-roster-publish-failed` and a refused one as `sms-consent-roster-publish-not-published`, and the consent stands. The scheduled publication still picks the change up later.
- **Snapshots copy only live consents.** `packages/server/lib/roster/groups-sync.ts` selects `staff_sms_consents` rows where `withdrawnAt` is null and the user is not disabled, and attaches each to the staff contact with a Google subject. A staff member with more than one live row fails the build with `LOCAL_CONTACT_CAPTURE_INVALID`. An activation reads the published snapshot, so a number that has not been published is not reachable by that activation ([roster and audience](roster-and-audience.md)).
- **Partner SMS endpoints reuse staff consent.** `packages/server/lib/partners/delivery.ts` links a partner's SMS endpoint to the staff consent that was live at the batch's creation instant, one number per partner admission. `packages/server/lib/notify/sms-policy.ts` resolves partner endpoints against the same consent row ([partner access](partner-access.md)).
- **Ending partner access withdraws consent directly.** `endPartnerAppAccess` in `packages/server/lib/partners/access.ts` ends a partner's sessions and device registrations and sets `withdrawnAt` on the partner user's live consents with its own database update. That path does not go through the consent capabilities, so the publish-after-consent wrapper does not run for it; the number leaves a snapshot only when a later publication runs.
- **Opt-outs are separate.** A carrier STOP is recorded by `record-sms-opt-out` as a fact about one delivery endpoint, keyed by roster snapshot, recipient, endpoint and provider reference, in `packages/server/lib/notify/sms-policy.ts`. The consent capabilities neither read nor write opt-out records, so a STOP does not withdraw the staff row and a live consent does not clear a STOP ([notification pipeline](notification-pipeline.md#stages-and-owners)).

## Invariants and change guidance

- Keep the number out of every log field, receipt, result reference and error message. `SmsConsentReceiptSchema`, the replay references and the human-route error mapping are the guardrails.
- Keep consent per person and per number. A second live row for the same user is a schema violation, and the roster build treats it as invalid.
- Change the disclosure by bumping `SMS_CONSENT_DISCLOSURE_VERSION` and the wording in the same change, and keep the earlier wording in history. Rows store the version only.
- Any change that lets a new version be submitted, or that changes which rows count as live, changes who a real activation can text. Treat it as an escalation point.
- Staff only, and no real numbers in fixtures: tests use synthetic numbers such as `+12535550123`.
- Narrow checks: `bun test packages/server/lib/capabilities/sms-consent.test.ts` (publish-after-consent cases, named `SMS consent publishes the roster`), `bun test packages/contracts/src/sms-consent.test.ts` (normalization, disclosure content and version), `bun test "packages/server/app/(app)/text-alerts/action-handlers.test.ts"` (web form rules and idempotency), and `bun test packages/mobile/src/features/sms-consent/model.test.ts`.
- Database-backed checks need `TEST_DATABASE_URL` (see [verification and testing](../testing/verification-and-testing.md)): `packages/server/lib/roster/groups-sync.integration.test.ts` exercises the live-consent filter, including a consent that is published, then withdrawn, and disappears from the next snapshot. `packages/server/lib/notify/sms-runtime-store.integration.test.ts` covers the send-side store.
- Scope boundary: the device-level check is `packages/mobile/native-tests/sms-consent.native.tsx`, which is conditional on a native change to the screen.
