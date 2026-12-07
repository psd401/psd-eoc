---
type: Domain Concept
title: Roster snapshots, group sources, and audience resolution
description: How Google Groups and manual or synthetic group sources become immutable roster snapshots with minimized recipient endpoints, how events resolve an audience from a pinned snapshot, and how staleness is reported.
tags: [roster, google-groups, audience, snapshots, staff-only]
openwiki:
  roles: [domain, workflow]
  change_kinds: [persistence, lifecycle, integration]
  source_paths:
    - packages/server/lib/roster/groups-sync.ts
    - packages/server/lib/roster/resolve.ts
    - packages/server/lib/roster/scheduled-publish.ts
    - packages/server/lib/roster/stale-report.ts
    - packages/server/app/api/jobs/roster-sync/runtime.ts
    - packages/server/db/schema/roster.ts
    - packages/server/db/schema/configuration.ts
    - packages/contracts/src/roster.ts
    - packages/contracts/src/group.ts
  symbols: [syncRoster, createSyncRosterHandler, verifyRosterSyncJobToken, resolveAudience, publishScheduledRosterSnapshot, buildStaleRosterReport, RosterPopulationSchema, RosteredPopulationSchema]
  test_paths:
    - packages/server/lib/roster/groups-sync.test.ts
    - packages/server/lib/roster/groups-sync.integration.test.ts
    - packages/server/lib/roster/resolve.test.ts
    - packages/server/lib/roster/scheduled-publish.test.ts
    - packages/server/lib/roster/stale-report.test.ts
    - packages/server/drizzle/roster-immutability.integration.test.ts
  invariants:
    - Activation uses only a complete, immutable last-good snapshot; no complete snapshot means fail closed for that audience.
    - A partial or rejected sync never replaces an earlier snapshot.
    - Roster data is staff-only and minimized; no student, guardian or location data.
  validation_commands: [bun test packages/server/lib/roster]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:07:26.159Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-d28d9f7eb0b500054343b7a5
    resource: repo://infra/src/monitoring.ts
  - id: openwiki-source-93861ec35c61071b2e56e3b7
    resource: repo://packages/contracts/src/roster.ts
  - id: openwiki-source-7535b69f79f11fe6961f4f28
    resource: repo://packages/server/app/(admin)/facilities/roster-publish.ts
  - id: openwiki-source-43beef8ae72771ca42fc9f0c
    resource: repo://packages/server/app/api/jobs/roster-sync/runtime.ts
  - id: openwiki-source-f9f734f67d74b50714af1673
    resource: repo://packages/server/drizzle/migrations/0002_roster_graph_immutability.sql
  - id: openwiki-source-69eca9137e5233898bb06c78
    resource: repo://packages/server/drizzle/roster-immutability.integration.test.ts
  - id: openwiki-source-aa8011a8091db1ae96d69045
    resource: repo://packages/server/lib/auth/access-membership-sync.ts
  - id: openwiki-source-497d9d388e41469052616c45
    resource: repo://packages/server/lib/auth/google-access-membership.ts
  - id: openwiki-source-31052992abd52c7ab251ad7c
    resource: repo://packages/server/lib/auth/google-roster-config.ts
  - id: openwiki-source-07567532871c3ceaa634e0ac
    resource: repo://packages/server/lib/config/staff-email.ts
  - id: openwiki-source-406e77fda11b26657639ab9e
    resource: repo://packages/server/lib/roster/groups-sync.test.ts
  - id: openwiki-source-12adf15f2725c1d697942e6a
    resource: repo://packages/server/lib/roster/groups-sync.ts
  - id: openwiki-source-13be7fb73b5cc45a6afc3e18
    resource: repo://packages/server/lib/roster/resolve.test.ts
  - id: openwiki-source-8a2a8963c41bc4bdcc3b6a95
    resource: repo://packages/server/lib/roster/resolve.ts
  - id: openwiki-source-f8dd77b380f30e1c34abe2c4
    resource: repo://packages/server/lib/roster/scheduled-publish.test.ts
  - id: openwiki-source-68e1d21d4e73e90e96792eed
    resource: repo://packages/server/lib/roster/scheduled-publish.ts
  - id: openwiki-source-8e4e366abd956bd6ac742f0b
    resource: repo://packages/server/lib/roster/stale-report.integration.test.ts
  - id: openwiki-source-87de7c7cdb19848c61c80bd0
    resource: repo://packages/server/lib/roster/stale-report.test.ts
  - id: openwiki-source-f4f86630f84dc1e9e74e8d0b
    resource: repo://packages/server/lib/roster/stale-report.ts
  - id: openwiki-source-420e36d788917464181e5a4f
    resource: repo://packages/server/scripts/operations/sync-access-membership.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:07:26.159Z" }
---

# Roster snapshots, group sources, and audience resolution

**Consult this page** when changing who an event notifies, how Google Groups membership reaches the roster, the synthetic roster, or roster-health reporting.

## Data boundary

- The repository holds no student data: no rosters of students, schedules, locations, or guardian data. Roster members are staff only. A roster member is a staff address in the deployment's hosted domain, and a synthetic member is an address under `.invalid` that cannot route to anyone.
- Group addresses and Google Group IDs are tenant configuration stored in database rows (`group_sources`), never literals in source. The staff domain is read from deployment configuration through `lib/config/staff-email.ts`.
- Real contact data never enters the repository. Endpoints (email, push tokens, phone numbers) exist only in database rows and in immutable snapshot rows, and the stale report never returns them.
- Google Groups responses are untrusted input. Every payload is validated by content before it can change membership (see [Google membership refresh](#google-membership-refresh)).
- Partner recipients are never rostered. `RosterPopulationSchema` includes `partner` for the notification population of admitted first responders, but `RosteredPopulationSchema` excludes it, so no snapshot, recipient, or roster endpoint holds one. The database refuses it in `roster_source_configurations`. See [partner audience](partner-audience.md).

## Model

- **Group sources** (`group_sources`, `group_members`; `GroupSourceSchema` in `contracts/src/group.ts`): kinds `google-group`, `manual`, and `synthetic`; purposes `access`, `building` (tied to a facility), and `others`. `access` groups authorize sign-in and can never enter a roster snapshot. Admin pages: `app/(admin)/access`, `facilities`, `integrations`; capabilities `create-group-source`, `update-group-source`, `set-manual-roster-members`.
- **Roster source configurations** (`roster_source_configurations` plus facility and group link tables) are versioned. Each configuration carries a single population. `rosterSourceConfigurationRevisionDigest` hashes the configuration and its sources, excluding the membership-read timestamp, so a sync can detect that the exact revision it read has changed.
- **Snapshots** (`roster_snapshots`, `roster_recipients`, `roster_recipient_group_sources`, `roster_endpoints`, `roster_snapshot_sources`, `roster_sync_results`, `roster_sync_group_failures`): immutable and population-tagged. Each snapshot records its expected and completed source groups and the recipients with provenance back to those groups.
- **Facilities and neighborhoods** (`facilities`, `neighborhood_versions`, `neighborhood_facilities`): a neighborhood version groups schools on one campus. An event at one school reaches its campus-mates, but an isolated facility reaches only its own lists.

## Google membership refresh

Google Groups membership does not flow through `syncRoster`. The sync reads only what is already in `group_members`. The Google read happens in the access-membership run (`lib/auth/access-membership-sync.ts`, scope `roster`), which is invoked by `scripts/operations/sync-access-membership.ts`.

- The roster scope covers the `building` and `others` purposes (`scopePurposes`). The `access` scope covers sign-in groups separately, and its runs are scoped and idempotent on their own keys.
- The Cloud Identity client (`lib/auth/google-access-membership.ts`) reads the configured group with the read-only `cloud-identity.groups.readonly` scope. The reader credential is checked by `lib/auth/google-roster-config.ts` before use, and its certificate URL must match the service account.
- Each membership payload is parsed with strict Zod schemas. The evaluator refuses a direct edge that is not a `USER` or that carries a namespace (`NESTED_OR_NON_USER_MEMBERSHIP`), a member outside the staff domain (`NON_STAFF_MEMBERSHIP`), a repeated membership or email (`DUPLICATE_PROVIDER_MEMBERSHIP`, `DUPLICATE_EVALUATED_EMAIL`), a repeated page token (`GROUP_PAGINATION_LOOP`), and more than 1,200 members. Pagination is capped at 100 pages.
- Immediately after the roster-scope run, the scheduled script calls `publishScheduledRosterSnapshot`. The publication is unconditional and never fatal. A refusal leaves the previous complete snapshot authoritative, and the script logs the outcome.

## Sync flow

<!-- openwiki: mermaid parse failed and this diagram was converted to a text fence so it does not break rendering. Fix the diagram source and restore the mermaid fence. Parser error: Heuristic: a semicolon inside a label breaks rendering; rephrase the label. -->
```text
flowchart LR
  AM[Scheduled access-membership run, roster scope] -->|validated Cloud Identity reads| GM[group_members]
  GM --> PUB[publishScheduledRosterSnapshot]
  EB[EventBridge event] --> RT[POST /api/jobs/roster-sync]
  RT -->|bearer token and strict envelope| SY[syncRoster]
  ADM[Administrator publish or manual save] --> SY
  PUB --> SY
  SY --> V{every configured source read, valid, and not suspicious?}
  V -- yes --> S[new immutable snapshot and complete result]
  V -- no --> R[recorded failed or partial-rejected result and alert; last complete snapshot stays]
```

Caption: the scheduled publish, the EventBridge route, and the administrator publish all call `syncRoster`. Only a complete result creates a snapshot.

### Entry points

- `app/api/jobs/roster-sync/runtime.ts` (`handleRosterSyncPost`) is the EventBridge entry point. It accepts only `POST`. It compares the bearer token (`PSD_EOC_ROSTER_SYNC_JOB_TOKEN`, at least 32 characters) in constant time before it reads the body. It then requires a JSON content type, caps the body at 16 KiB, decodes UTF-8 strictly, and parses a strict EventBridge envelope whose `detail` is a `SyncRosterInput`. The job actor is `roster-sync-job`, and the idempotency key is `eventbridge:<event id>`. Any execution failure returns a 503 with the message that the last complete snapshot remains active.
- `scheduled-publish.ts` (`publishScheduledRosterSnapshot`) runs the same handler as a system actor for the current staff configuration. Its key is bucketed to a 2-hour interval (`roster-publish:scheduled:`), so a redelivered occurrence collapses into one publication while each new interval publishes again. An SMS consent change uses its own key (`roster-publish:sms-consent:<status>:<consent id>`); see [staff SMS consent](sms-consent.md).
- An administrator's publish (`app/(admin)/facilities/roster-publish.ts`) calls `syncRoster` directly with an `administrator` context and the session's actor. Saving the people on a manual source publishes through the same path, and a refused publication is reported to the administrator.
- `createSyncRosterHandler` registers `sync-roster` in the capability catalog. The scheduled route authorizes through `createScheduledRosterSyncAuthorizer`, which accepts only the `roster-sync-job` system actor with a scheduler-authenticated context.

### What `syncRoster` does

1. **Reserve.** The request is parsed and its digest computed. `reserve` inserts an `idempotencyRecords` row for `sync-roster`, keyed by principal digest and idempotency key. A key reused with a different request digest is `IDEMPOTENCY_CONFLICT`. An `in-progress` reservation older than 15 minutes is marked abandoned and failed. A completed reservation replays the stored result without fetching or publishing again. A failed reservation is terminal (`ROSTER_SYNC_REPLAY_FAILED`).
2. **Load the pinned configuration.** `loadSourceConfiguration` reads the exact configuration version. `assertLoadedConfiguration` checks the revision digest, that every expected source is present and unchanged, and that every configured facility has a building source. Source configuration versions must not move backwards (`SOURCE_CONFIGURATION_ROLLBACK`), and the lineage must match the latest snapshot (`SOURCE_CONFIGURATION_LINEAGE_AMBIGUOUS`).
3. **Read each source.** Sources are read with bounded concurrency (default 5, at most 20). Each read loads `group_members` rows for the source, lowercases and validates them, refuses an inactive source (`GROUP_SOURCE_INACTIVE`), and refuses more than 1,200 members. Staff members must match the staff domain with no Google subject. Synthetic members must be `.invalid` addresses with no Google subject (`SYNTHETIC_MEMBER_ROUTABLE`).
4. **Check counts.** Counts are compared with the last complete baseline without exposing identities. A building source that is empty fails with `EMPTY_BUILDING_GROUP`, unless it is a waiting Google building group that has no Google group ID yet. A building source that loses at least 5 members and keeps less than 80% of its previous count fails with `SUSPICIOUS_BUILDING_GROUP_DROP`.
5. **Decide.** Any failed source produces `recordRejected`. The outcome is `failed` when no source completed and `partial-rejected` otherwise. Nothing is published. When every source succeeds, the sync loads local contacts, builds recipients, validates a snapshot draft, and calls `publishComplete`.
6. **Alert.** A result other than `complete` emits a structured `roster-sync-alert` log line that carries only codes and identifiers. A failure before a durable result emits `execution-failed`.

A build error that is not a named `RosterSyncError` is logged through `describeRosterBuildRejection` as field paths, Zod issue codes, and schema limits, never the rejected value. Every configured source then records that build code as its failure.

## Recipients and endpoints

`buildRecipients` merges members by canonical staff email. Two sources that disagree about one member's identity fail with `ROSTER_MEMBER_CONFLICT`. Each recipient receives:

- one `email` endpoint for the member's address;
- push endpoints from the local device registrations of the matching staff user, excluding revoked enrollments, disabled users, and unregistered tokens. Only one push provider per device and platform is selected, according to the exact push-provider cutover. Devices are ordered most recently seen first;
- one `sms` endpoint only when the staff member has a live consent (`withdrawnAt` is null). A withdrawn consent stays as evidence and is excluded from the next snapshot.

Each recipient holds at most `MAX_RECIPIENT_ENDPOINTS` (10). Email and SMS always fit, and push takes the remaining room in recency order. Local contact matching uses the canonical staff email or the Google subject. A partner never matches, because a partner has no Google subject.

## Atomic publication and immutability

`publishComplete` runs in one transaction:

- It takes a per-population advisory lock, runs at read committed, and row-locks the configuration rows it re-reads (`for share`) so the configuration cannot change before commit.
- It refuses publication when the current configuration digest differs from the one that was read (`SOURCE_CONFIGURATION_CHANGED`), when the latest snapshot is no longer the baseline that was observed (`ROSTER_BASELINE_CHANGED`), or when a captured push registration changed before commit (`LOCAL_CONTACT_CAPTURE_CHANGED`).
- It inserts the next version (`latest + 1`) of the snapshot, its facilities, its expected and completed sources, its recipients, provenance rows, and endpoints, then the complete sync result, all in that transaction.

The database enforces immutability. Migration `0002_roster_graph_immutability.sql` installs triggers that reject updates to snapshot, configuration, provenance, and result child rows, guards monotonic snapshot inserts, and revokes `UPDATE` and `DELETE` on the roster tables. `drizzle/roster-immutability.integration.test.ts` checks this at the database layer.

## Audience resolution

`lib/roster/resolve.ts#resolveAudience` is pure. It takes the pinned `RosterSnapshot` and an event's `facilityId`, and it has no database, provider, or Google dependency.

- The facility must be covered by the snapshot (`MISSING_AUDIENCE_FACILITY`, `MISSING_TARGET_FACILITY`), and it must have a complete building source (`MISSING_BUILDING_SOURCE`).
- The event reaches the school's own building sources. Unless the school is isolated, it also reaches the building sources of campus-mates that the snapshot covers and that have a building list, and every `others` source. A campus-mate without a building list adds nobody and refuses nothing.
- An isolated facility reaches only its own building sources, and no campus or `others` source selects it in either direction.
- Only recipients with an active endpoint remain. A recipient's provenance must match the selected sources, or resolution fails with `GROUP_SOURCE_PROVENANCE_CONFLICT`. An endpoint that belongs to two recipients fails with `ENDPOINT_PROVENANCE_CONFLICT`.
- The returned plan repeats the snapshot id, version, population, and source configuration, so a later sync or configuration edit cannot change a delivery already planned.

Failures carry closed, non-PII codes. The activation preview shows channel coverage and reason codes such as `NO_RECIPIENTS` and `NO_PUSH_ENDPOINTS` (see [event lifecycle and activation](event-lifecycle-and-activation.md)). The [notification pipeline](notification-pipeline.md) reads endpoints from the snapshot named in its batch and never rebuilds a recipient list. Partners do not pass through `resolveAudience`; see [partner audience](partner-audience.md).

## Stale roster report

`get-stale-roster-report` is a capability (`executeStaleRosterReportQuery` and `createGetStaleRosterReportHandler` in `lib/roster/stale-report.ts`). It is also exposed to MCP and the agent roster report. It returns a PII-free `StaleRosterReport`:

- **Status precedence:** `failed` when an unresolved failed sync exists; `unknown` when no complete snapshot exists; `stale` when the snapshot is older than the threshold, has a recipient with no usable endpoint, has a stale endpoint, or the scoped store omitted stale rows from its page; otherwise `current`.
- **Unresolved failure:** a failed or partial-rejected result counts only when there is no complete snapshot or it completed at or after the latest snapshot's capture time. A newer complete snapshot clears older failures.
- **Stale reasons:** `no-endpoint`, `no-active-endpoint`, `no-active-push-endpoint`, and endpoint reasons, including `sms-opted-out`. Push unregistrations and SMS opt-out or opt-in are projected from append-only facts over the immutable snapshot, and the SMS lifecycle follows the phone number across snapshots.
- **Scope:** the store applies the caller's facility scope before reading. A facility sees recipients through building provenance only. Facility-unbound `others` failures remain visible to every facility so that none claims current health. Results are bounded by `MAX_SCOPED_RECIPIENTS` (200) and paged with an opaque cursor.

Operations use the `roster-sync-failure-age` and `roster-sync-success-age` alarms in `infra/src/monitoring.ts`, and the procedure in `docs/runbooks/roster-sync.md`.

## Failure semantics

- A partial or rejected sync never replaces an earlier snapshot. Its result is recorded, and the previous complete snapshot stays active.
- When no complete snapshot resolves an approved audience, activation fails closed for that audience.
- A Google outage does not invalidate sessions and is not a live dependency of activation. Activation reads only snapshots.
- Manual edits do not bypass completeness. A manual save publishes through the same `syncRoster` path, and a refusal is shown to the administrator without changing the previous snapshot.

## Change guidance

- Source or population changes start in `contracts/src/roster.ts` and `group.ts`, then `db/schema/roster.ts` (new migration; never edit an applied one), `groups-sync.ts`, and `resolve.ts`.
- Membership-read changes belong in `lib/auth/google-access-membership.ts` and `access-membership-sync.ts`, and they must keep the content checks above.
- Synthetic roster fixtures come from `db/bootstrap-synthetic-groups.ts` and `psdEoc:syntheticGroups` in CDK context (see [configuration and readiness](../operations/configuration-and-readiness.md)). Real and synthetic members must never share one snapshot.
- Focused checks: `bun test packages/server/lib/roster`, plus the database-backed variants (`groups-sync.integration.test.ts`, `stale-report.integration.test.ts`, and `drizzle/roster-immutability.integration.test.ts`), which need the synthetic test database (see [verification and testing](../testing/verification-and-testing.md)).
- Runbook: `docs/runbooks/roster-sync.md`.
- Related: [identity and access](identity-and-access.md) for sign-in membership, which uses the access scope of the same membership refresh, and [capability engine](../architecture/capability-engine.md) for how `sync-roster` and `get-stale-roster-report` are authorized.
