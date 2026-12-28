---
type: Domain Concept
title: "Partner access: admissions, provider sync, and expiry sweep"
description: "How non-district first responders are admitted, refused, renewed, disabled, and expired through append-only partner admissions, a separate partner identity provider, the Access page, and the daily partner-access sweep."
tags: [partner-access, identity, admissions, expiry, cognito, ses]
openwiki:
  roles: [domain, operations]
  change_kinds: [identity, lifecycle, persistence, scheduled-job]
  source_paths:
    - packages/contracts/src/partner-admission.ts
    - packages/server/lib/auth/partner-admission.ts
    - packages/server/lib/partners/access.ts
    - packages/server/lib/partners/sweep.ts
    - packages/server/lib/partners/providers.ts
    - packages/server/lib/partners/messages.ts
    - packages/server/app/(admin)/access/partner-capabilities.ts
    - packages/server/app/(admin)/access/api/route.ts
    - packages/server/scripts/operations/sweep-partner-access.ts
    - workers/email/ses-events.ts
    - infra/src/config.ts
    - infra/terraform/stateful/main.tf
  symbols: [PartnerAdmissionSchema, partnerAdmissionStatus, decidePartnerAccess, invitePartner, disablePartner, reconcilePartnerAccess, projectPartnerAccess, runPartnerAccessSweep, resolvePartnerProviders, UNTRACKED_MAIL]
  test_paths:
    - packages/contracts/src/partner-admission.test.ts
    - packages/server/lib/auth/partner-admission.database.test.ts
    - packages/server/lib/partners/sweep.database.test.ts
    - packages/server/lib/partners/providers.test.ts
    - packages/server/app/(admin)/access/partner-capabilities.database.test.ts
    - packages/server/app/(admin)/access/access-admin-view.test.tsx
    - packages/server/scripts/operations/sweep-partner-access.test.ts
    - infra/test/stack/psd-eoc-stack.test.ts
  invariants:
    - A partner holds the partner role alone and is admitted only by a current partner admission, never by a Google group.
    - Partner admissions and their endings are append-only; expiry is exactly one year after admission.
    - At most one unended admission exists per address.
    - The sweep never disables a partner for inactivity.
    - Partner mail is sent only with the partner configuration set, never the alert set; partner access stays off when that set name is missing.
  validation_commands:
    - bun test packages/contracts/src/partner-admission.test.ts packages/server/lib/partners/providers.test.ts packages/server/scripts/operations/sweep-partner-access.test.ts
verified:
  - by: openwiki/0.9.0
    at: 2026-12-28T08:06:27.130Z
sources:
  - id: openwiki-source-dd74743ad8d0c369452b69b2
    resource: repo://infra/src/config.ts
  - id: openwiki-source-f6d8d2317352d47afc2de551
    resource: repo://infra/src/stack/psd-eoc-stack.ts
  - id: openwiki-source-2465ccf98bfcc061727cc8e9
    resource: repo://infra/terraform/stateful/main.tf
  - id: openwiki-source-f3797d6b13bab046eabc34da
    resource: repo://packages/contracts/src/capability-catalog.ts
  - id: openwiki-source-2e2e61ff686b57a758665bb3
    resource: repo://packages/contracts/src/identity.ts
  - id: openwiki-source-b7a83666fb916d618a7e63f3
    resource: repo://packages/contracts/src/partner-admission.ts
  - id: openwiki-source-527309d952c905018ce33396
    resource: repo://packages/server/app/(admin)/access/api/route.ts
  - id: openwiki-source-55337fc3029dded7f16e6acb
    resource: repo://packages/server/app/(admin)/access/partner-capabilities.ts
  - id: openwiki-source-4b18ec80b70406acd9cdd24f
    resource: repo://packages/server/app/api/webhooks/ses/runtime.ts
  - id: openwiki-source-85439fc0fd2d050190892ccb
    resource: repo://packages/server/drizzle/migrations/0059_partner_identity_and_admissions.sql
  - id: openwiki-source-905b9d753cf8368613bc2da8
    resource: repo://packages/server/drizzle/migrations/0060_partner_provider_syncs_and_notices.sql
  - id: openwiki-source-85bf96b2f1df2671f32f8eda
    resource: repo://packages/server/lib/auth/identity-providers.ts
  - id: openwiki-source-5d08fbe817eaa6fff181d51f
    resource: repo://packages/server/lib/auth/partner-admission.ts
  - id: openwiki-source-421fa399cabd6d33d5b99137
    resource: repo://packages/server/lib/auth/sessions.ts
  - id: openwiki-source-76996effbf5562a3e5ea890f
    resource: repo://packages/server/lib/partners/access.ts
  - id: openwiki-source-fb0f97a882a4e32449382c04
    resource: repo://packages/server/lib/partners/providers.ts
  - id: openwiki-source-e08cea1e24bd2d123c281529
    resource: repo://packages/server/lib/partners/sweep.ts
  - id: openwiki-source-ff58b298bd1b7be011c6eef8
    resource: repo://packages/server/scripts/operations/sweep-partner-access.ts
  - id: openwiki-source-eb7c734eb6b9a808b103e846
    resource: repo://workers/email/email-message.ts
  - id: openwiki-source-7217cf91f1ce70787df8ae7c
    resource: repo://workers/email/ses-events.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-28T08:06:27.130Z" }
---

# Partner access: admissions, provider sync, and expiry sweep

**Consult this page** when changing how a non-district responder (for example a fire or police responder) gets, keeps, loses, or renews access, the Access page's Partners section, the partner identity provider calls, partner mail, or the daily sweep.

Partner access is a second identity kind beside district staff. Staff sign in with Google and get roles from Google Groups ([identity and access](identity-and-access.md)). A partner signs in through a separate partner identity provider and is admitted only by an administrator's partner admission. The partner has no Google identity, no group, and no staff role. `docs/ARCHITECTURE.md` (section "Partner access") states the policy; this page records how the source implements it. Which real events alert an admitted partner is a separate administrator setting, stored as versions and covered in [partner alert settings](partner-alert-settings.md); admission decides who may hold an account, not which events reach them.

## Concepts

- **Partner identity.** A `users` row keyed by issuer and subject. Staff rows use the Google issuer and keep `google_subject`; a partner row has a non-Google issuer and a null `google_subject` (`packages/server/db/schema/identity.ts`, migration `0059_partner_identity_and_admissions.sql`). The `partner` role is held alone: `isExclusiveRoleSet` in `packages/contracts/src/shared.ts`, a `UserSchema` refinement, and the `psd_eoc_guard_partner_role_exclusive` trigger all enforce it. `StaffRoleSchema` excludes `partner`, so no access group can grant it.
- **Admission.** An append-only `partner_admissions` row (`PartnerAdmissionSchema` in `packages/contracts/src/partner-admission.ts`). `expires_at` is a generated column, one UTC calendar year after `admitted_at`; `partnerAdmissionExpiresAt` mirrors that rule so contracts can check a record. A renewal or a corrected address is a new admission whose `supersedes_admission_id` names the old one.
- **Ending.** `partner_admission_endings` holds at most one row per admission, with reason `disabled`, `expired`, or `superseded`. Only the system ends an admission as `expired` (no actor). An administrator's `disabled` and `superseded` always name the actor (`PartnerAdmissionEndingSchema`, enforced by a check in the table).
- **Status.** `partnerAdmissionStatus` returns the ending reason when one exists, otherwise `expired` as soon as `now` reaches `expiresAt`, otherwise `active`. Expiry therefore refuses access at the instant of the date, before the sweep writes an ending.
- **Provider state.** `partner_provider_syncs` records each provider step the app confirmed (`enabled` or `disabled`). `partner_notices` records each email sent (`invitation` or `expiry-notice`; one expiry notice per admission, enforced by a partial unique index). `partner_access_reviews` records one inactivity review per quarter.

## Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Active: invite creates admission, expires one year later
  Active --> Expired: expiry instant, sweep records expired ending
  Active --> Disabled: administrator disables
  Active --> Superseded: renewal or corrected address
  Expired --> [*]
  Disabled --> [*]
  Superseded --> [*]
```

Caption: admission status as derived by `partnerAdmissionStatus`. Re-inviting a disabled or expired partner creates a new admission that is only linked as history; it never reopens the ended record. The Access page shows an `active` admission as `invited` until the partner has signed in after it was granted.

## Invite, correct, renew, and re-invite

Administrators act on the Access page's Partners section. Every partner change is a web-only, human-only capability (`invite-partner`, `disable-partner`, `reconcile-partner-access`, `list-partners` in `packages/contracts/src/capability-catalog.ts`, all under the web-administration invocation policy). None is offered to agents or MCP. The web route `packages/server/app/(admin)/access/api/route.ts` maps form intents to the wrappers in `packages/server/app/(admin)/access/partner-capabilities.ts`.

`invitePartner` (`packages/server/lib/partners/access.ts`) runs inside the admin capability transaction and takes a per-address advisory lock (`lockPartnerAddress`) on the new address and on any address it replaces. It refuses an address in the staff domain, an address that a Google staff identity already uses, and an address that already has an unended admission. A corrected address or renewal names the admission it replaces, which is ended `superseded` in the same transaction. Provider and email work comes after the admission commits, so a provider or mail failure leaves a visible pending step rather than undoing the admission.

```mermaid
sequenceDiagram
  participant Admin as Administrator on Access page
  participant Route as Access API route
  participant Cap as partner-capabilities
  participant DB as partner tables
  participant Cognito as Partner user pool
  participant SES as SES partner mail
  Admin->>Route: invite-partner form
  Route->>Route: refuse when providers are unconfigured
  Route->>Cap: executeInvitePartnerCapability
  Cap->>DB: insert admission and supersede replaced one
  Route->>Cap: executeReconcilePartnerAccessCapability
  Cap->>Cognito: AdminCreateUser with SUPPRESS, or AdminGetUser then AdminEnableUser
  Cap->>DB: insert enabled provider sync
  Cap->>SES: branded invitation
  Cap->>DB: insert invitation notice
  Route-->>Admin: partner-invited or partner-invite-pending
```

Caption: an invitation is complete only when the provider step and the invitation step both confirm. `reconcilePartnerAccess` records each confirmed step, so a retry from the partner list converges instead of duplicating an account or an email.

`disablePartner` ends the admission as `disabled` with the actor's id, then `endPartnerAppAccess` cuts the partner out of the app at once: it revokes every live session, appends push-token unregistrations for their devices, and withdraws the user's staff SMS consents. The provider account is disabled by reconciliation (`CognitoPartnerDirectory.ensureDisabled` signs the user out everywhere, then disables; a missing account is treated as already disabled).

Re-inviting an ended partner calls `invitePartner` with no replacement id. That creates a new admission and re-enables the same provider account. Renewal uses the same path with the current, unended admission named as the replacement: the current admission is ended `superseded` and the new one runs one year from the renewal. Because the replaced admission is ended, an already-expired admission cannot be renewed; it needs a re-invite.

## Provider state on the Access page

`projectPartnerAccess` derives each row from the latest records, not from a stored status:

- `status`: `invited` (active admission, no sign-in since it was granted), `active`, `disabled`, `expired`, or `superseded`.
- `providerPendingStep`: `enable` when an active admission has no confirmed `enabled` sync; `disable` when an ended admission has no confirmed `disabled` sync and no other active admission uses the same address; null when the provider matches.
- `invitationSentAt` and `lastSignInAt`. A sign-in is the newest server session for that non-Google identity.
- `textAlerts`: `not-signed-up`, `signed-up`, or `opted-out` (the partner replied STOP). It reads the partner account's live SMS consent for the admitted address (`staffSmsConsents`, withdrawn consents excluded) and the number's newest STOP or START fact through `loadSmsPhoneOptOuts` with partner endpoints included. The Partners table shows it as the Text alerts column. Opt-out applies to the number, so partners who share one number opt out together; the delivery mechanics are in [partner audience](partner-audience.md#status-and-known-gaps).

The provider stub used in tests is `syntheticPartnerProviders`, selected only by the synthetic pool id `SYNTHETIC`, which a deployed stack cannot carry (`resolvePartnerProviders` in `packages/server/lib/partners/providers.ts`). With the pool unconfigured (`UNCONFIGURED` or absent), `resolvePartnerProviders` returns null, the Access page omits partner controls, and the invite route refuses before writing. A real pool with no `PSD_EOC_SES_FROM_ADDRESS` or no `PSD_EOC_SES_CONFIGURATION_SET_NAME` also returns null, so partner access stays off rather than sending mail whose bounces no one sees.

## Sessions and access decisions

Partner access is decided per request, never by a group. `decidePartnerAccess` (`packages/server/lib/auth/partner-admission.ts`) finds the address's unended admission and refuses with `NO_PARTNER_ADMISSION`, `PARTNER_ADMISSION_ENDED`, or `PARTNER_ADMISSION_EXPIRED`. `DrizzleSessionStore` in `packages/server/lib/auth/sessions.ts` chooses this path whenever `isPartnerIdentityIssuer` is true for the user's issuer. `partnerAccessAsAccessDecision` then restates the result as `roles: ['partner']` with no group sources and no staff account. Its facility scope comes from `partnerFacilityScope`: the stored limit, less every isolated facility. A partner with no remaining facility is refused with `NO_PARTNER_FACILITIES`, so isolated facilities never admit an outside responder.

A partner session records `authorization.kind = 'partner-admission'` with the admission id and `admissionExpiresAt` (`PartnerAdmissionSessionAuthorizationSchema` in `packages/contracts/src/identity.ts`). It carries no Google membership windows. `authorizeStoredSession` refuses a partner session at or after its expiry, and `sessionAuthorizationUsableUntil` gives the mobile client the same deadline, so a cached partner session stops being usable at expiry. A renewal keeps an open session working because the next read finds the new admission current. The sign-in that creates the session, and its one-day cap, are described in [partner web sign-in](partner-sign-in.md#one-day-sessions); what the session may run is set by the partner allowlist in [capability engine](../architecture/capability-engine.md#partner-sessions-and-the-allowlist).

## Daily sweep

`runPartnerAccessSweep` (`packages/server/lib/partners/sweep.ts`) runs once a day from `packages/server/scripts/operations/sweep-partner-access.ts`. The stack schedules it as the ECS Fargate task `PartnerSweepTaskDefinition` with the EventBridge rule `psd-eoc-partner-access-sweep-daily` at `cron(0 14 * * ? *)`, enabled only when `ShouldUsePartnerUserPool` holds (`infra/src/stack/psd-eoc-stack.ts`). Each step is idempotent and commits per admission:

1. Ends every admission past its expiry as `expired` (no actor) and cuts the partner out of the app.
2. Reconciles every ended admission whose provider step is still `disable`, completing disables that the provider did not confirm.
3. Sends exactly one `expiry-notice` to each active or invited partner whose admission expires within `PARTNER_EXPIRY_NOTICE_DAYS` (14). The notice row and the send share a transaction under a unique index, and a failed send leaves no row, so the next run retries it.
4. Once per quarter (`reviewQuarter`, unique on `partner_access_reviews.quarter`), mails administrators the inactivity review: current partners with no sign-in since their current admission was granted, and those with no sign-in for `PARTNER_INACTIVITY_DAYS` (90). The review never disables anyone, and it is sent only when administrator group addresses exist.

The script exits with status 1 when any provider change or notice is still pending, so the task alarm shows it. With partner access unconfigured it logs `partner-access-sweep-skipped` and opens no database connection.

## Partner mail

Partner account mail is sent directly by the web runtime and the sweep task through `SesPartnerMailer` (`packages/server/lib/partners/providers.ts`), not by the email worker. The mailer builds the body with `buildAccountEmailContent` from `workers/email/email-message.ts`, which uses the alert email's branded shell but no real/drill banner. It calls SES with the sender from `PSD_EOC_SES_FROM_ADDRESS` (with an optional display name), `ConfigurationSetName` from `PSD_EOC_SES_CONFIGURATION_SET_NAME`, and the `psd-eoc-message` tag set to `partner-account`. The mailer's constructor throws on a blank set name, and `resolvePartnerProviders` keeps partner access off when either variable is missing, so partner mail is never sent without its own set.

Reply-To is set per message. The expiry notice and the quarterly review name the administrator access group addresses (`administratorGroupAddresses`), so a partner's reply reaches administrators; the invitation sends no Reply-To.

The stack defines that set, `psd-eoc-production-partner` (`SES_PARTNER_CONFIGURATION_SET_NAME` in `infra/src/config.ts`), and gives both the web task and the sweep task a reference to it, which also orders each task after the set. The set is never the alert set, so partner mail never enters alert delivery evidence. Its bounce, complaint and reject events go to an SNS topic (`PartnerEmailEventsTopic`) that the [alarm mailer](../operations/infrastructure.md#partner-account-mail-configuration-set) forwards to the operations mailbox as raw event JSON. No code reads that owner-alert path, and no suppression is recorded from it; SES account-level suppression still applies.

Since issue #597, partner alerts also send under this set, so the same set has a second destination that publishes SEND, DELIVERY, BOUNCE, COMPLAINT and REJECT to the signed evidence topic the SES callback reads. Account mail on that path carries no alert correlation tags, so the callback classifies it as `UNTRACKED_MAIL` (`workers/email/ses-events.ts`) and acknowledges it with 204 without recording anything. Only correlated alert mail becomes a delivery fact; see [partner audience](partner-audience.md#delivery-reaching-the-pinned-partners-at-send-time) and [notification pipeline](notification-pipeline.md). Alerts still reach people only through the [channel workers](../integrations/channel-workers.md).

```mermaid
flowchart LR
  Web["Web task and sweep task (SES SendEmail)"] -->|"FromEmailAddress, ConfigurationSetName psd-eoc-production-partner"| Set["SES set psd-eoc-production-partner"]
  Set -->|"owner-alert: BOUNCE, COMPLAINT, REJECT"| Topic["SNS PartnerEmailEventsTopic"]
  Topic -->|"Lambda subscription"| Mailer["alarm-mailer Lambda"]
  Mailer -->|"SES email with raw event JSON"| Ops["operations mailbox"]
  Set -->|"alert evidence: SEND, DELIVERY, BOUNCE, COMPLAINT, REJECT"| Evidence["signed SES evidence topic"]
  Evidence -->|"SES callback, UNTRACKED_MAIL acknowledged"| Callback["SES webhook callback"]
```

Caption: the owner-alert path reaches a person through the mailer that carries alarms, and no code reads it. The evidence path is the one the SES callback reads; for account mail it records nothing.

Cognito's own email, the one-time-password codes it sends to a partner's address, is a different path. The partner pool sends it through the district SES identity and names its own `psd-eoc-<environment>-cognito` configuration set, never the alert set (`psd-eoc-transactional`) and never the partner account-mail set (`psd-eoc-production-partner`). That set's bounce, complaint and reject events go by SNS email to the owner group and are read by a person, not by the alert callback. The `aws_sesv2_configuration_set.cognito` resource in `infra/terraform/stateful/main.tf` carries `lifecycle { ignore_changes = [delivery_options] }`: SES reports a delivery-options block (`max_delivery_seconds = 0`) for a set that declares none, so the provider does not remove it on apply, and a `delivery_options` block added to that resource has no effect. The Terraform side is in [infrastructure](../operations/infrastructure.md#configuration-set-for-cognito-mail).

## Known gaps

- **Partner sign-in is built but unverified against a real pool.** The emailed-code route at `/partner-sign-in`, the optional passkey (#599), and the native app's partner screen with its device passkey (#598, #647) are described in [partner web sign-in](partner-sign-in.md). The browser flows prove them only against the synthetic stand-in and Chromium's virtual authenticator, and `lib/testing/partner-session.ts` remains a test helper that writes the same rows directly. The stack grants `AdminInitiateAuth`, `AdminRespondToAuthChallenge`, `StartWebAuthnRegistration` and `CompleteWebAuthnRegistration` to the web task, and `lib/auth/partner-otp.ts` and `lib/auth/partner-passkey.ts` call them. The readiness state is recorded in `docs/INTEGRATIONS.md` only.
- **Rollout and administration procedure** (order of deployment, invitations, disables, expiry and renewal, text opt-out, rollback) is the [partner access runbook](../../docs/runbooks/partner-access.md). It is a procedure, not a description of current state. Its live steps are dated in the readiness register, not here. The register's 2026-11-01 entries record the migrations and partner mail changes (steps 6 and 7), the pool apply (step 2), and a later `cdk deploy` that supplied the `PartnerUserPool*` parameters; no partner admission is recorded as existing.
- **Live state is not recorded here.** Whether partner access is configured or verified on a deployment is a readiness claim owned by `docs/INTEGRATIONS.md`; see [configuration and readiness](../operations/configuration-and-readiness.md).

## Change navigation

- **Where to start:** the admission rules in `packages/contracts/src/partner-admission.ts`, then `packages/server/lib/partners/access.ts` for writes and `packages/server/lib/auth/partner-admission.ts` for the per-request decision.
- **Invariants to keep:** a partner is never granted through a group (`StaffRoleSchema`, the `group_sources` role check); an admission and its ending are never updated; expiry is computed by the database and checked by `partnerAdmissionExpiresAt`; a sign-in or session never outlives the admission; the sweep only disables provider accounts for ended admissions (its provider loop calls only `reconcilePartnerAccess` on `disable` steps); partner mail uses the deployment sender and the partner configuration set only, never the alert set.
- **Partner mail change (sender, set, events):** the set name lives in `infra/src/config.ts`, the stack wiring in `infra/src/stack/psd-eoc-stack.ts`, and the runtime read in `resolvePartnerProviders`. Change them together and follow the recipe in [infrastructure](../operations/infrastructure.md#change-recipes).
- **Provider calls and IAM must match.** `CognitoPartnerDirectory` calls `AdminCreateUser`, `AdminGetUser`, `AdminEnableUser`, `AdminUserGlobalSignOut`, and `AdminDisableUser`. The web task's policy in `infra/src/stack/psd-eoc-stack.ts` grants those five. The sweep task grants only `AdminDisableUser` and `AdminUserGlobalSignOut`, because it never enables an account. Changing a provider call means changing both grants and the stack test.
- **Adding a partner capability** follows the same surface as any admin mutation: catalog entry in `capability-catalog.ts`, handler in `partner-capabilities.ts`, id in `ADMIN_MUTATION_IDS` (`packages/server/lib/capabilities/admin.ts`), the persisted enum in `db/schema/enums.ts`, and a migration extending `mutation_capability` (migration `0060` adds `invite-partner` to it and shows the pattern). See [capability engine](../architecture/capability-engine.md#change-recipes).
- **Partner sign-in or session lifetime** is not in this page's code: change `lib/auth/partner-sign-in.ts` and `partner-session.ts` as described in [partner web sign-in](partner-sign-in.md#change-navigation). The admission rules here still decide access at every sign-in and read.
- **Changing expiry or notice timing** touches three places that must agree: the generated column in migration `0059`, `partnerAdmissionExpiresAt`, and `PARTNER_EXPIRY_NOTICE_DAYS` in `sweep.ts`.

## Focused tests

| Behavior to check | Test file | Find by name |
| --- | --- | --- |
| Expiry arithmetic, status instants, ending and supersession rules | `packages/contracts/src/partner-admission.test.ts` | `is the same UTC time one calendar year later`, `is active until the expiry instant and expired from it on`, `disable and supersession always name an administrator` |
| Partner session shape and staff session compatibility | `packages/contracts/src/partner-admission.test.ts` | `a partner session carries its admission and no membership windows` |
| Group never admits a partner; session decided by admission; expiry refuses before the sweep | `packages/server/lib/auth/partner-admission.database.test.ts` | `a group can never admit a partner, even one whose address it lists`, `an expired admission refuses a session before any sweep ends it`, `a renewal keeps an open partner session working` |
| Invite, re-invite, correction, disable, and pending provider steps | `packages/server/app/(admin)/access/partner-capabilities.database.test.ts` | `an invitation is pending until the provider and the email both confirm`, `a provider failure leaves visible drift that a retry completes`, `a corrected address replaces the admission`, `disable ends the admission, cuts the partner out at once` |
| Sweep expiry, one notice, retry after failure, quarterly review, append-only | `packages/server/lib/partners/sweep.database.test.ts` | `sends exactly one notice 14 days before expiry`, `a failed notice is retried by the next run`, `sends the review to administrators once per quarter`, `admission rows are only ever appended by the sweep` |
| Provider adapter: create, re-enable, sign-out before disable, safe errors, pool selection | `packages/server/lib/partners/providers.test.ts` | `re-enables an existing disabled account instead of failing`, `signs the account out everywhere, then disables it`, `is off when the pool is unconfigured or absent` |
| Partner mail needs its own configuration set | `packages/server/lib/partners/providers.test.ts` (`the SES partner mailer`, `partner provider configuration`) | `cannot be built without a configuration set`, `stays off for a real pool with no configuration set`, `builds the SES mailer for a real pool with a configuration set` |
| Partner mail names the partner set, never the alert set; event topic watched by the alarm mailer | `infra/test/stack/psd-eoc-stack.test.ts` | `gives partner account mail its own set with a watched bounce destination` (`configured-unverified provider readiness boundary`), and the partner grant assertions in `partner user pool boundary` |
| Script exits quietly when unconfigured | `packages/server/scripts/operations/sweep-partner-access.test.ts` | `does nothing, and opens no database, when partner access is unconfigured` |
| Access page controls match state | `packages/server/app/(admin)/access/access-admin-view.test.tsx` | `offers no partner controls when partner access is not configured`, `offers resend, disable and correction only for current admissions` |
| Infrastructure grants and schedule | `infra/test/stack/psd-eoc-stack.test.ts` | `gives the partner-access sweep only disable, sign-out, and partner mail, gated on the condition`, `confines an unconfigured deployment to the gated grants, the service env, and the disabled sweep` |
| A partner session reaching an administrator page gets the admin refusal, not a server error | `packages/server/app/(admin)/access/partner-capabilities.database.test.ts` | `a partner session gets the admin refusal its page renders, not a server error` |
| Browser flow (synthetic IdP and mailer) | `packages/server/e2e/partner-access.flow.ts` | Playwright test names `admin invites partner → partner listed as invited`, `a partner who replied STOP shows as opted out of texts`, `admin disables partner → partner session refused`, `expired partner is refused`, `admin renews partner` |
| Text alerts column: not signed up, signed up, opted out by STOP, shared number | `packages/server/lib/partners/access.ts` (`projectPartnerAccess`) with `packages/server/lib/partners/delivery.database.test.ts` | the browser test above is the page-level check; delivery-side STOP behavior is in `delivery.database.test.ts` (text reaches a partner until they withdraw) |
| Browser flow: a signed-in partner joins and posts to a live drill, and sees no staff-only controls | `packages/server/e2e/partner-event-participation.flow.ts` | `partner joins a live drill and posts`, `partner has no start/end/admin controls` (conditional; needs the Playwright run) |

## Validation

Narrow and quiet, no database needed:

```bash
bun test packages/contracts/src/partner-admission.test.ts packages/server/lib/partners/providers.test.ts packages/server/scripts/operations/sweep-partner-access.test.ts
```

Database-backed suites need the synthetic database (`bun run test:db:start`, see [verification](../testing/verification-and-testing.md)):

```bash
bun test packages/server/lib/partners/sweep.database.test.ts packages/server/app/(admin)/access/partner-capabilities.database.test.ts packages/server/lib/auth/partner-admission.database.test.ts
```

Escalate when a change crosses a boundary: stack or IAM changes add `bun test infra/test/stack/psd-eoc-stack.test.ts`; schema or migration changes add `bun test packages/server/drizzle/migration-chain.test.ts` and `bun scripts/check-applied-migrations.ts origin/main HEAD`. The Playwright flow (`bun run test:e2e:issue-340`, which runs `packages/server/e2e/run.ts`) needs a built server and Chromium, so run it only for changes to the Access page or the admin routes.

## Scope boundaries

- Inactivity is reviewed, never acted on. Do not add an automatic disable outside expiry or an administrator's decision.
- No partner data goes into staff tables, group sources, or staff roles, and no partner email goes through the alert configuration set.
- Provider readiness and live verification belong in `docs/INTEGRATIONS.md`, not in this page.

Related: [partner alert settings](partner-alert-settings.md) (which real events alert partners, configured by administrators), [partner audience](partner-audience.md) (how current admissions are pinned to a live incident and sent as a partner slice), [identity and access](identity-and-access.md) (staff sign-in and sessions), [infrastructure](../operations/infrastructure.md#how-the-stack-gates-it) (pool, sweep task, and grants), [data model](data-model.md) (partner tables and append-only triggers), [channel workers](../integrations/channel-workers.md) (the alert email shell the partner mailer reuses), [mobile app](../integrations/mobile-app.md) (cached session deadline).
