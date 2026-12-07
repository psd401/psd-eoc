---
type: Data Model
title: Database schema, migrations, and append-only data rules
description: PostgreSQL schema groups owned by packages/server (events, delivery, roster, identity, configuration, event types, audit), how they relate, the Drizzle migration chain (0000–0066) and bootstrap flow, and the append-only, superseding-correction, and never-edit-an-applied-migration rules.
tags: [database, drizzle, postgres, migrations, schema, append-only]
openwiki:
  roles: [domain, architecture]
  change_kinds: [persistence, migration, schema]
  source_paths:
    - packages/server/db/schema.ts
    - packages/server/db/schema
    - packages/server/db/client.ts
    - packages/server/db/seed.ts
    - packages/server/drizzle/migrate.ts
    - packages/server/drizzle/migrations
    - packages/server/scripts/operations/bootstrap.ts
    - scripts/check-applied-migrations.ts
  symbols: [createDatabaseClient, readDatabaseConfig, migrateDatabase, databaseExecuteRows, seedDatabase]
  test_paths:
    - packages/server/drizzle/migration-chain.test.ts
    - packages/server/db/schema-enums.test.ts
    - packages/server/db/schema-exports.test.ts
    - packages/server/drizzle/database.integration.test.ts
    - packages/server/drizzle/roster-immutability.integration.test.ts
    - scripts/check-applied-migrations.test.ts
  invariants:
    - Applied migration files and journal entries are never edited, renamed, or deleted; the journal only grows; no down migrations.
    - Event journals, transitions, audit, delivery attempts and evidence, and roster snapshots are append-only.
    - Persisted capability and grant enums are derived from the contracts catalog and must stay supersets of the allowlists.
  validation_commands:
    - bun test packages/server/drizzle/migration-chain.test.ts packages/server/db/schema-enums.test.ts packages/server/db/schema-exports.test.ts
    - bun scripts/check-applied-migrations.ts origin/main HEAD
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:07:26.159Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-f317ee207e1653d2033c81a4
    resource: repo://CONTRIBUTING.md
  - id: openwiki-source-afb48608afe2befba83eaadd
    resource: repo://packages/server/db/schema-enums.test.ts
  - id: openwiki-source-55c41761921534f88ad15cba
    resource: repo://packages/server/db/schema/audit.ts
  - id: openwiki-source-682bd26a8485a951c4ae18e9
    resource: repo://packages/server/db/schema/enums.ts
  - id: openwiki-source-dce3dd0a49042df443ddaec0
    resource: repo://packages/server/db/schema/events.ts
  - id: openwiki-source-0967c3ba710fb8bc4b29caaa
    resource: repo://packages/server/drizzle/migrate.ts
  - id: openwiki-source-47ceb6bc6099626f8055b742
    resource: repo://packages/server/drizzle/migration-chain.test.ts
  - id: openwiki-source-1e9afe631184b7d98e77f80d
    resource: repo://packages/server/drizzle/migrations/0000_youthful_captain_stacy.sql
  - id: openwiki-source-bffd53b0e880adcbfd574075
    resource: repo://packages/server/drizzle/migrations/0003_many_ezekiel_stane.sql
  - id: openwiki-source-1d478729f8f05628b8cceefe
    resource: repo://packages/server/drizzle/migrations/0062_partner_alert_settings.sql
  - id: openwiki-source-722315ff5bcdd25d90559f4c
    resource: repo://packages/server/drizzle/migrations/0065_append_only_delivery_facts.sql
  - id: openwiki-source-4145f7c67ecf9df416c5a42a
    resource: repo://packages/server/drizzle/migrations/meta/_journal.json
  - id: openwiki-source-bc9df061952283f0d572961d
    resource: repo://scripts/check-applied-migrations.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:07:26.159Z" }
---

# Database schema, migrations, and append-only rules

Storage is PostgreSQL (Aurora in production) accessed with Drizzle ORM. `db/client.ts` `createDatabaseClient(readDatabaseConfig())` supports two drivers selected by `DATABASE_DRIVER`: `postgres` (local/tests, `postgres` npm package with a repo patch in `patches/`) and `aws-data-api` (RDS Data API, used by some operational paths). `databaseExecuteRows` normalizes raw-SQL results across both. Table definitions are in `packages/server/db/schema/*.ts` and re-exported from `db/schema.ts`; relations in `db/relations.ts`.

## Schema groups

| File | Main tables | Role |
| --- | --- | --- |
| `schema/events.ts` | `events`, `eventTransitions`, `activationPreviews`, `activationPreviewPartners` (the partners a live preview pinned, see [partner audience](partner-audience.md)), `preparedActivations`, `preparedActivationConsumptions`, `lifecycleConsequencePreviews`, `journalEntries`, `mediaUploadIntents`, `mediaRecords` | Event lifecycle and room ([lifecycle](event-lifecycle-and-activation.md), [media](media-records-and-audit.md)) |
| `schema/delivery.ts` | `notificationIntents`, `notificationIntentChannels`, `outbox`, `dispatchBatches`, `partnerEndpoints` (partner counterpart of a roster endpoint, recorded by `lib/partners/delivery.ts` the first time a partner is reached), `channelAttempts`, `channelAttemptExecutions`, provider-IO ledgers (`expoPushProviderIo`, `smsProviderIo`, `sesEmailProviderIo`), receipt/retry schedules, `deliveryEvidence`, `endpointStatusRecords`, `smsOptOutRecords` | Notification pipeline ([pipeline](notification-pipeline.md)) |
| `schema/roster.ts` | `rosterSourceConfigurations(+Facilities/+Groups)`, `rosterSnapshots(+Facilities/+Sources)`, `rosterSyncResults`, `rosterSyncGroupFailures`, `rosterRecipients`, `rosterEndpoints` | Immutable audiences ([roster](roster-and-audience.md)) |
| `schema/identity.ts` | `users`, `userRoles`, `admittedAccounts`, `userFacilityScopes`, `deviceEnrollments`, `sessions`, token issuance/rotation/replay/revocation, `connectivityEpochs`, `devicePushTokenRegistrations/Unregistrations`, `idempotencyRecords`, `humanConfirmationRecords`, `agents`, `agentApiKeys(+Facilities/Grants/Revocations)`, `staffSmsConsents`, `partnerAlertSettings` | Auth, devices, capability idempotency, agent keys ([identity](identity-and-access.md), [agent API](../integrations/agent-api-and-mcp.md)); `partnerAlertSettings` is the append-only table of [partner alert settings](partner-alert-settings.md) |
| `schema/configuration.ts` | `facilities`, `threats`, `neighborhoodVersions`, `neighborhoodFacilities`, `groupSources`, `groupMembers`, `securityAuditFacilityAnchors` | Tenant configuration rows |
| `schema/event-types.ts` | `eventTypes`, `eventTypeVersions`, `eventTypeTemplates`, `eventTypeVersionDrafts`, `eventTypeDraftTemplates`, `channelConfigurations` | Versioned notification wording and channel switches |
| `schema/audit.ts` | `securityAuditEntries`, `securityAuditChainAnchors` | Hash-chained audit |
| `schema/enums.ts` | Postgres enums (`pgEnum`) for persisted values | Built from the `@psd-eoc/contracts` Zod schemas through `contractPgEnum`, so the database vocabulary follows the contracts catalog |
| `schema/shared.ts` | Shared column helpers (for example the audit digest, occurred-at, and audit-code columns) | Reused by several schema files |

```mermaid
erDiagram
  FACILITIES ||--o{ EVENTS : hosts
  ROSTER_SNAPSHOTS ||--o{ EVENTS : pins_audience
  EVENTS ||--o{ EVENT_TRANSITIONS : appends
  EVENTS ||--o{ JOURNAL_ENTRIES : appends
  EVENTS ||--o{ MEDIA_RECORDS : has
  EVENTS ||--o{ NOTIFICATION_INTENTS : produces
  NOTIFICATION_INTENTS ||--|| OUTBOX : queued_by
  OUTBOX ||--o{ DISPATCH_BATCHES : publishes
  DISPATCH_BATCHES ||--o{ CHANNEL_ATTEMPTS : attempts
  CHANNEL_ATTEMPTS ||--o{ DELIVERY_EVIDENCE : proves
  ROSTER_SNAPSHOTS ||--o{ ROSTER_ENDPOINTS : contains
  USERS ||--o{ SESSIONS : holds
  AGENTS ||--o{ AGENT_API_KEYS : owns
```

Caption: core relationships (foreign keys in `schema/events.ts` and `schema/delivery.ts`; `outbox.intent_id` is unique via `outbox_intent_uq`; several links such as event and roster snapshot are composite and enforced with unique constraints rather than only simple FKs).

## Append-only journal and audit rules

Event journals and most operational truth are append-only, and the rule is enforced in the database, not only by convention.

- **Corrections are superseding entries.** A `journal_entries` row can name the earlier entry it supersedes through `supersedes_entry_id` and `supersedes_entry_sequence`. The composite foreign key keeps the superseded entry in the same event, and a CHECK requires that the superseded sequence be lower than the new row's sequence. A supersession also carries a `supersession_kind` (`correction` or `redaction`) and a non-empty `supersession_reason`; `system` entries cannot supersede. The original row is never edited to fix it.
- **Triggers refuse UPDATE and DELETE.** Migration `0000` defines `psd_eoc_reject_immutable_mutation` (refuses any UPDATE with "immutable truth cannot be changed") and `psd_eoc_reject_delete` (refuses DELETE with "records are retained"). It attaches them to the append-only tables, including `journal_entries`, `event_transitions`, `notification_intents`, `dispatch_batches`, `channel_attempts`, `delivery_evidence`, `endpoint_status_records`, `sms_opt_out_records`, and `security_audit_entries`, and to the roster snapshot tables. Event identity and the real/drill classification have their own guard (`events_identity_guard`), which permits only the lifecycle columns to change.
- **Hash-chained security audit.** `security_audit_entries` carries a `sequence`, a `previous_hash`, and an `entry_hash`. CHECKs require the first entry to be sequence 1 with no previous hash, every other entry to have one, and both hashes to be 64-character lowercase hex. `security_audit_chain_anchors` records external anchors, so deleting the tail of the chain is detectable; a database trigger, not application writers, owns inserts into that table.
- **Application role privileges.** The app connects as the restricted `psd_eoc_app` role (`scripts/operations/application-role.ts`). Migration `0065_append_only_delivery_facts.sql` revokes UPDATE on `channel_attempts` and `endpoint_status_records` from that role, so delivery facts are appended and never updated, even though the triggers already refused the change.
- **Partner tables reuse the same pattern.** Append-only partner tables reuse the partner-admission guard `psd_eoc_reject_partner_admission_mutation` from `0059`; `0062_partner_alert_settings.sql` attaches it to `partner_alert_settings` as `BEFORE UPDATE OR DELETE`, and a new decision is a new version. The application role receives `SELECT` plus column-level `INSERT` grants. `packages/server/app/(admin)/partner-alerts/capabilities.database.test.ts` tests this for [partner alert settings](partner-alert-settings.md#focused-tests).

## Migrations

- Drizzle SQL files live in `packages/server/drizzle/migrations`. The journal `meta/_journal.json` has 67 entries, `0000` through `0066`, and there is exactly one `.sql` file per entry. Snapshots are kept in `meta/` for most entries but not all: some hand-written migrations, such as `0002` and `0015`–`0022`, have no snapshot, and the chain test accepts that. Generate with `bun run --cwd packages/server db:generate`; apply with `db:migrate` (`drizzle/migrate.ts` `migrateDatabase`).
- Migrations `0059`–`0062` add the partner identity, admissions, provider sync, access review, and alert-settings tables. Migrations `0063` (the `partner` notification population, partner endpoints, and the generated `event_roster_population` column) and `0064` (partner counts and the pinned preview partner set) are the partner notification path described in [partner audience](partner-audience.md). Migration `0065` revokes UPDATE on delivery facts, and `0066` adds a partial index on `delivery_evidence(provider, provider_reference)` for receipt lookups and enables `pg_stat_statements`.
- Migration `0000` creates the application role with `IF NOT EXISTS`; the test runner pre-creates cluster roles to avoid a parallel-shard race ([verification](../testing/verification-and-testing.md)).
- **Applied migrations are preserved byte-for-byte, and down migrations are never run or written.** Editing, renaming, reordering, or deleting an applied migration, or changing an existing journal entry, rewrites history. Rules for history are enforced by two checks:
  - `scripts/check-applied-migrations.ts <base> <head>` is the guard for migration history. It compares the merge base with the head. It fails when any `.sql` file under the migrations folder that the base carries is modified or deleted, and when a journal entry that exists at the base is removed or changed. Adding a migration is always allowed. The script explains that Drizzle stores a hash of each applied file and never re-checks it, so an edit would silently diverge the file from what ran. The only exception is a commit carrying a `Migration-History-Override:` trailer, which is meant for restoring a file to the text that was actually applied.
  - `migration-chain.test.ts` guards the chain without a database. It requires journal `idx` values numbered contiguously from zero, a strictly increasing `when` timestamp for every entry (Drizzle applies a migration only when its timestamp exceeds the highest one already recorded, so a non-increasing stamp would be skipped forever), exactly one SQL file per journal entry, a snapshot for the newest entry and none beyond it, a single unbroken `prevId` chain among the snapshots present, distinct parents, and the `postgresql` dialect at snapshot version 7.
  - `migration-0049.integration.test.ts` and `capability-value-retirement.integration.test.ts` show patterns for data-rewriting and enum-retirement migrations.
- Enum and capability lists in the database mirror the contracts catalog. Adding a capability or agent grant requires a migration extending the persisted enums (`mutationOrderAfter` / `agentGrantOrderAfter` in the catalog control insertion order) and passing `schema-enums.test.ts`. See [engine](../architecture/capability-engine.md#change-recipes).
- `drizzle/migrate.ts` applies migrations only. District configuration (access group, facilities, campuses, threats, synthetic groups) is applied by the deployment bootstrap (`packages/server/scripts/operations/bootstrap.ts`, holding an advisory lock) and `db/bootstrap-*.ts`; `db/seed.ts` seeds synthetic data for local/test use. Seeds must be idempotent by semantic existence for append-only tables (`docs/learnings/database/`).
- Roles: the app connects as a restricted application role (`scripts/operations/application-role.ts`); schema triggers and constraints enforce immutability for roster snapshots and similar tables (`roster-immutability.integration.test.ts`).

## Rules for changes

- Every record is retained, and the written policy prohibits any automated disposition of them (policy in `docs/ARCHITECTURE.md` records-retention section, enforced as text by `verify:docs`). Corrections are superseding rows with provenance, never edits or deletes.
- Schema changes go in a new migration. Applied migrations are preserved byte-for-byte: do not edit a migration already on the base branch, do not run or add a down migration, and do not reorder or renumber journal entries. The event journal is append-only in the same way: corrections are new superseding rows. Run `bun scripts/check-applied-migrations.ts origin/main HEAD` before merging.
- Prefer extending an existing table/file over creating parallel structures; keep contracts schemas the source of truth and map rows to contracts with `*Schema.parse` in stores.
- Tests that need a database are named `*.database.test.ts` or `*.integration.test.ts` and read `TEST_DATABASE_URL`; they run in the full gate only. Start the synthetic DB with `bun run test:db:start`.
- Narrow check after a schema change: the three `bun test` files in `validation_commands`, then the owning store's `*.database.test.ts`.
