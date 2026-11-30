---
type: Domain Concept
title: "Partner alert settings: which real events alert partners"
description: "The district administrator setting that chooses which response families alert partners and which threats never do, saved as append-only versions on the Partner alerts page, with its defaults, save and conflict rules, and how the effective settings are read at activation preview planning."
tags: [partner-access, alerts, settings, versioning, admin]
openwiki:
  roles: [domain, architecture]
  change_kinds: [configuration, persistence, public-api]
  source_paths:
    - packages/contracts/src/partner-alert-settings.ts
    - packages/server/lib/partners/alert-settings.ts
    - packages/server/app/(admin)/partner-alerts/capabilities.ts
    - packages/server/app/(admin)/partner-alerts/api/route.ts
    - packages/server/app/(admin)/partner-alerts/page.tsx
    - packages/server/app/(admin)/partner-alerts/partner-alerts-view.tsx
    - packages/server/db/schema/identity.ts
    - packages/server/drizzle/migrations/0062_partner_alert_settings.sql
  symbols: [PartnerAlertSettingsSchema, DEFAULT_PARTNER_ALERT_SETTINGS, SetPartnerAlertSettingsInputSchema, PartnerAlertSettingsStateSchema, partnerAlertSettingsMatch, loadEffectivePartnerAlertSettings, loadPartnerAlertSettingsState, savePartnerAlertSettings, setPartnerAlertSettingsRegistration, partnerAlertSettings]
  test_paths:
    - packages/contracts/src/partner-alert-settings.test.ts
    - packages/server/app/(admin)/partner-alerts/capabilities.database.test.ts
    - packages/server/app/(admin)/partner-alerts/partner-alerts-view.test.tsx
    - packages/server/e2e/partner-alert-settings.flow.ts
  invariants:
    - The defaults are Lockdown and Modified Lockdown with no threat excluded until an administrator saves a version.
    - Settings name stable keys, never display names, and each key at most once.
    - Saved versions are append-only; a save based on a version that is no longer current is refused with a conflict.
    - Drills never alert partners, and channels are not a setting.
    - Partner alert settings are web-only human administration and never part of the partner allowlist.
  validation_commands:
    - bun test packages/contracts/src/partner-alert-settings.test.ts packages/server/app/nav/primary-nav-model.test.ts
verified:
  - by: openwiki/0.9.0
    at: 2026-11-30T08:08:00.380Z
sources:
  - id: openwiki-source-a4006ab2ccb729c11f8ebecb
    resource: repo://packages/contracts/src/event.ts
  - id: openwiki-source-f1c407f3c44576e25eafbaa8
    resource: repo://packages/contracts/src/partner-alert-settings.test.ts
  - id: openwiki-source-955429a17af09a9b9d35c55f
    resource: repo://packages/contracts/src/partner-alert-settings.ts
  - id: openwiki-source-be69882e38990c4336de11ed
    resource: repo://packages/contracts/src/partner-capabilities.test.ts
  - id: openwiki-source-90e413086a29f74dd2d86071
    resource: repo://packages/server/app/(admin)/partner-alerts/capabilities.database.test.ts
  - id: openwiki-source-1aaacddb94df1f99e63984c8
    resource: repo://packages/server/app/(admin)/partner-alerts/capabilities.ts
  - id: openwiki-source-abab3f97d4c0dfa1f166108f
    resource: repo://packages/server/app/(admin)/partner-alerts/page.tsx
  - id: openwiki-source-57ac9d76a9e41199f919f49f
    resource: repo://packages/server/app/(admin)/partner-alerts/partner-alerts-view.tsx
  - id: openwiki-source-fabd45fa730f6987fc4ccc47
    resource: repo://packages/server/app/nav/primary-nav-model.ts
  - id: openwiki-source-85439fc0fd2d050190892ccb
    resource: repo://packages/server/drizzle/migrations/0059_partner_identity_and_admissions.sql
  - id: openwiki-source-1d478729f8f05628b8cceefe
    resource: repo://packages/server/drizzle/migrations/0062_partner_alert_settings.sql
  - id: openwiki-source-49c8432b87bbc5ae3199ba51
    resource: repo://packages/server/lib/partners/alert-settings.ts
  - id: openwiki-source-8d0ef3a58ddaf92f02a49f1d
    resource: repo://packages/server/lib/partners/audience.ts
  - id: openwiki-source-74670995e455da61fbfc0c35
    resource: repo://packages/server/lib/partners/delivery.ts
generated: { by: "openwiki/0.9.0", at: "2026-11-30T08:08:00.380Z" }
---

# Partner alert settings: which real events alert partners

**Consult this page** when changing which response families or threats alert or are excluded for partners, the Partner alerts admin page, the saved-version table, or any code that reads the effective settings for partner recipients.

Partner responders are admitted by [partner access](partner-access.md) and sign in through [partner web sign-in](partner-sign-in.md). Which real events alert them is a separate setting that a district administrator owns on the Partner alerts page. The setting names stable keys only: response families by `event_types.family_key` and threats by `threats.key`. `docs/ARCHITECTURE.md` (section "Partner access") states the policy; this page records how the source implements it.

## What is set

- **Responses that alert partners** (`responseFamilyKeys`): a real event whose response family is listed alerts partners. An empty list turns partner alerts off entirely.
- **Threats that never alert partners** (`excludedThreatKeys`): an event with an excluded threat does not alert partners, whatever its response. The match is a pure check: a response must be listed, and the threat must not be excluded (`partnerAlertSettingsMatch`, `packages/contracts/src/partner-alert-settings.ts`). A threat-less event is not blocked by the threat list.
- **Defaults.** Until an administrator saves a version, `DEFAULT_PARTNER_ALERT_SETTINGS` applies: `responseFamilyKeys` of `lockdown` and `modified-lockdown`, and `excludedThreatKeys` empty (`packages/contracts/src/partner-alert-settings.ts`). The defaults are read in code, not from a row, so a deployment with no saved version alerts partners for exactly those two families.
- **Not settings.** Drills never alert partners, so there is no drill setting. Channels are not a setting either: a partner is emailed at the admitted address, and reached by push or text only after enrolling a device or consenting, as staff are.
- **Access.** Both capabilities, `get-partner-alert-settings` and `set-partner-alert-settings`, use the web-administration invocation policy: principal kind `human` and source `web` only. Neither is in `PARTNER_CAPABILITY_IDS`, so a partner session is refused. The contracts test `both capabilities are web-only administration and never a partner’s` pins this, and the partner allowlist test names both IDs in its `NEVER_PARTNER` list.

## Who alerts partners

Partner alerts apply only to a live incident. `previewReachesPartners` (`packages/contracts/src/event.ts`) is true only when the preview is kind `incident`, template mode `real`, and roster population `staff`. Drills, tests, and synthetic training never alert a partner, whatever the saved settings say. The settings then decide among live incidents: the response family of the event type must be listed, and the threat must not be excluded.

## Stored as append-only versions

Each save inserts one row in `partner_alert_settings` (`packages/server/db/schema/identity.ts`, migration `0062_partner_alert_settings.sql`). A row holds both lists, a `version` number (1, 2, …), `supersedes_version_id` naming the version it replaced (null only for version 1), and `created_by_user_id`. The highest version is current. With no row, the defaults apply.

The database enforces the version chain and bounds, mirrored by the contract schema:

- versions and successors are unique (`partner_alert_settings_version_uq`, `partner_alert_settings_supersedes_uq`);
- only version 1 replaces nothing, and a row never replaces itself;
- both lists are bounded: at most 100 response keys and 200 threat keys, each a one-dimensional array with no null entry.

A trigger, `partner_alert_settings_append_only`, reuses the partner-admission guard `psd_eoc_reject_partner_admission_mutation` (defined in migration `0059`), so a `BEFORE UPDATE OR DELETE` on the table raises an error. The application role is granted `SELECT` on the table and column-level `INSERT` only, with no `UPDATE` or `DELETE`. The contracts test for the version chain and the database test `the table owner cannot change or remove a version either` cover the rule, so no saved version is ever edited or removed.

Lists are stored sorted, so equal settings read back the same way. Both contract schemas refuse duplicate keys (`refineUniqueKeys`) and keys that are not stable-key shaped.

## Save flow

The Partner alerts page posts a form to `/partner-alerts/api`, whose route (`partner-alerts/api/route.ts`) requires the intent `set-partner-alert-settings`, parses the form, and calls `executeSetPartnerAlertSettingsCapability`. The capability runs inside the audited capability engine (see [capability engine](../architecture/capability-engine.md#partner-sessions-and-the-allowlist)).

```mermaid
sequenceDiagram
  participant Admin as Administrator on Partner alerts page
  participant Route as partner-alerts/api/route.ts
  participant Cap as executeSetPartnerAlertSettingsCapability
  participant Lib as savePartnerAlertSettings
  participant DB as partner_alert_settings
  Admin->>Route: form POST (checked keys, baseVersionId, intent)
  Route->>Cap: parsePartnerAlertSettingsForm, then executeMutation
  Cap->>Cap: guard, admin role and human actor required
  Cap->>Lib: save (idempotency replay checked by engine)
  Lib->>DB: advisory lock partner-alert-settings
  Lib->>DB: read current version, compare with baseVersionId
  alt base is stale
    Lib-->>Cap: CONFLICT, refused as 409
  else keys unknown
    Lib-->>Cap: VALIDATION_ERROR, refused as 400
  else valid
    Lib->>DB: insert version = current + 1, supersedes current
    Lib-->>Cap: new version, audit target configuration
  end
  Route-->>Admin: redirect with settings-saved
```

Caption: the base-version check is what stops two administrators from silently overwriting each other; the transaction-scoped advisory lock makes the check and the insert one step. A response key is accepted only if a real event type (template mode `real`) has that family; a threat key only if the threat exists, retired or not. The capability maps `VALIDATION_ERROR` to 400 and `CONFLICT` to 409.

The capability handler accepts only a human actor; any other actor is refused as `FORBIDDEN`. On success it sets the audit target to the new version as a `configuration` target.

Idempotent retries replay the stored version by its id (`resultReference` is the version id, and `loadReplay` reloads it), so a retried form post writes no second version. A replay whose version can no longer be loaded is refused as a conflict.

## What the page shows

`loadPartnerAlertSettingsState` returns the current version (null before the first save), the settings in effect, the response choices and the threat choices in one read:

- **Response choices** are every family with a real event type, named by its latest real version and ordered by display order. A saved family with no published real version stays listed and checked, named by its key with the suffix “(no published response)”, so saving never silently drops it. A default this district has no real version of is not offered, because a save would refuse it.
- **Threat choices** include retired threats. A retired threat is listed only while it is excluded, so saving the page does not silently remove the exclusion.
- The page (`partner-alerts/page.tsx`) is administrator-only: it reads the state through the admin query capability, and a 403 `AdminCapabilityError` renders the refusal view instead of any settings. The form posts a hidden `baseVersionId`, the current version's id or an empty value when none is saved. The status message is one allowlisted key (`settings-saved`).
- The admin navigation entry `Partner alerts` (`packages/server/app/nav/primary-nav-model.ts`) requires the `district-admin` authorization tier and the `get-partner-alert-settings` capability.
- The page states that partner alert delivery is not turned on yet. That is the page's copy, and it is not what the routing code below implies; verify the current delivery state before relying on either.

## Routing: read when a live incident is planned

`resolvePartnerAudience` in `packages/server/lib/partners/audience.ts` reads the effective settings when an activation preview is planned. It returns no partners unless `previewReachesPartners` holds and the facility is not isolated. It then resolves the response family of the event type version, and the threat key when the event has a threat (a threat the catalog cannot name alerts nobody). It loads the effective settings through `loadEffectivePartnerAlertSettings` and asks `partnerAlertSettingsMatch`. Only if that matches does it select admitted partners: every admission that is not ended and not expired at the preview's time, ordered by admission time and id, capped at `PARTNER_AUDIENCE_MAX_RECIPIENTS` (1,200). When more partners qualify, the shortfall is logged and the first admissions are kept.

The selected admission ids are pinned beside the preview in `activation_preview_partners`, in the same transaction, by `recordActivationPreviewPartners`. Partners are never part of staff rosters: staff rosters are built from Google groups and skip partners (`packages/server/lib/roster/groups-sync.ts`). Delivery to the pinned partners is described in [notification pipeline](notification-pipeline.md), and [partner audience](partner-audience.md) covers who a live incident pins and how each channel reaches them. The dispatch batch reads the pinned set through `loadEventPartnerAudience`, so an all-clear or reactivation reaches the set its activation pinned.

A saved setting therefore changes who the next live incident's preview pins. It never changes an event already started: the pinned set is read from the activation authorization, so later changes to settings, admissions, or isolation do not widen or narrow it.

## Change navigation

- **Where to start:** the schema shape in `packages/contracts/src/partner-alert-settings.ts`, then the store in `packages/server/lib/partners/alert-settings.ts` (writes in `savePartnerAlertSettings`, reads in `loadEffectivePartnerAlertSettings` and `loadPartnerAlertSettingsState`), then the capability registration in `packages/server/app/(admin)/partner-alerts/capabilities.ts`.
- **Invariants to keep:** settings are keyed, never named; a save names the version it replaces and is refused if that is no longer current; no row is ever edited or removed; the partner allowlist never gains these IDs; partner alerts never gain a drill or channel setting.
- **Adding a capability or a column** follows the recipe in [capability engine](../architecture/capability-engine.md#change-recipes). A new persisted enum entry needs a new migration, and the pattern to copy is `0062`. A change to a list bound must change the contract, the database check, and the migration together.
- **Changing the defaults** changes `DEFAULT_PARTNER_ALERT_SETTINGS` in `packages/contracts/src/partner-alert-settings.ts`, which the contracts test pins by its literal value. Existing saved versions are unaffected, because the defaults apply only when no version exists.
- **Partner alert routing** is `packages/server/lib/partners/audience.ts` (who a live incident pins) and `packages/server/lib/partners/delivery.ts` (where each is reached at send time).

## Focused tests

| Behavior to check | Test file | Find by name |
| --- | --- | --- |
| Defaults, key-only lists, no duplicates, empty list valid, version chain rules, current version in effect | `packages/contracts/src/partner-alert-settings.test.ts` | `defaults to Lockdown and Modified Lockdown with no threat excluded`, `a save names keys, never display names, each at most once`, `no responses at all is a valid save: it turns partner alerts off`, `only the first version replaces nothing, and none replaces itself`, `the settings in effect are the current version once one exists` |
| Web-only human administration, never partner | `packages/contracts/src/partner-alert-settings.test.ts` | `both capabilities are web-only administration and never a partner’s` |
| Partner allowlist excludes both IDs | `packages/contracts/src/partner-capabilities.test.ts` | `interfaces hide exactly what the allowlist refuses a partner` (`NEVER_PARTNER` list) |
| Defaults before any save; response and threat choices; retired threat | `packages/server/app/(admin)/partner-alerts/capabilities.database.test.ts` | `before any save, partners are alerted for Lockdown and Modified Lockdown only` |
| Saving the untouched default page | same file | `saving the untouched default page is accepted` |
| Save as a new version naming its administrator and predecessor; stored sorted | same file | `each save is a new version naming its administrator and the version it replaced` |
| Empty response list turns alerts off | same file | `no responses at all is a saved setting that turns partner alerts off` |
| Stale page refused, no overwrite | same file | `a save from a stale page is refused instead of overwriting a newer one` |
| Unknown response or threat refused | same file | `refuses a response or threat this deployment does not have` |
| Retried save replays the same version | same file | `a retried save replays the same version instead of writing another` |
| Staff and partner sessions refused | same file | `only an administrator may read or change them`, `a partner session can neither read nor change them` |
| Application role can append and read, never change; owner cannot change or remove | same file | `the application role can append and read versions but never change one`, `the table owner cannot change or remove a version either` |
| Database bounds lists and refuses null keys | same file | `the database bounds the lists and refuses null keys` |
| Page states, checked choices, retired and unpublished keys, refusal view, allowlisted status | `packages/server/app/(admin)/partner-alerts/partner-alerts-view.test.tsx` | `before any save, the default responses are checked and no base version is sent`, `shows the saved version and keeps a retired threat that is still excluded`, `a saved response with no published version stays checked and can be removed`, `a default this district has no real version of is not offered, so the untouched page saves`, `a non-administrator sees the refusal and no settings`, `status messages are allowlisted` |
| Navigation entry for administrators only | `packages/server/app/nav/primary-nav-model.test.ts` | `matches authenticated, admin, and district-admin server authorization tiers` |
| Browser flow: defaults, save, second version | `packages/server/e2e/partner-alert-settings.flow.ts` | `admin edits partner alert settings` |

## Validation

Quiet and narrow, no database:

```bash
bun test packages/contracts/src/partner-alert-settings.test.ts packages/server/app/nav/primary-nav-model.test.ts
```

The store and capability tests need the synthetic database (`bun run test:db:start`, see [verification and testing](../testing/verification-and-testing.md)):

```bash
bun test "packages/server/app/(admin)/partner-alerts/capabilities.database.test.ts"
```

Run the browser flow only when the Partner alerts page or its route changes. It runs through `packages/server/e2e/run.ts`, needs a built server and Chromium, and writes evidence only when `PSD_EOC_E2E_UPDATE_EVIDENCE=true`. Schema or migration changes add the checks in [data model](data-model.md).

## Related

[Partner access](partner-access.md) (who is admitted), [partner web sign-in](partner-sign-in.md) (what a partner session may run), [event types and templates](event-types-and-templates.md) (the response families these keys name), [identity and access](identity-and-access.md) (administrator roles), [data model](data-model.md) (the table and its append-only rules), and the audience and dispatch pages this setting feeds: [roster and audience](roster-and-audience.md) and [notification pipeline](notification-pipeline.md), and [partner audience](partner-audience.md) (who a live incident pins and how each channel reaches them).
