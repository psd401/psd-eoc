---
type: Architecture Overview
title: PSD EOC architecture overview
description: Package ownership, runtime topology, non-negotiable safety rules, and cross-package data flow for the psd-eoc emergency notification platform (contracts, server, mobile, MCP, workers, infra).
tags: [architecture, monorepo, safety]
openwiki:
  roles: [architecture, repository]
  change_kinds: [cross-package, contracts]
  source_paths: [docs/ARCHITECTURE.md, AGENTS.md, package.json, packages/contracts/src/index.ts]
  invariants:
    - Cross-package domain changes land in packages/contracts first.
    - Web, REST, and MCP all mutate through the one server capability engine.
    - The four human-only actions are never reachable by automation.
verified:
  - by: openwiki/0.9.0
    at: 2026-12-28T08:06:27.130Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-e8e61d605125cac4d909755e
    resource: repo://docs/ARCHITECTURE.md
  - id: openwiki-source-39c5b1eb7f5ccde28f75001e
    resource: repo://infra/lambda/delivery-router/index.mjs
  - id: openwiki-source-862443b88cee5adeb9e4ba55
    resource: repo://infra/README.md
  - id: openwiki-source-f6d8d2317352d47afc2de551
    resource: repo://infra/src/stack/psd-eoc-stack.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-f3797d6b13bab046eabc34da
    resource: repo://packages/contracts/src/capability-catalog.ts
  - id: openwiki-source-9eefd17ac029a9f2130e1d7c
    resource: repo://packages/contracts/src/capability.ts
  - id: openwiki-source-920db8ff90df839575b7c11b
    resource: repo://packages/contracts/src/event-type.ts
  - id: openwiki-source-5cc19039a2a3fd12c19a62a0
    resource: repo://packages/contracts/src/human-only.ts
  - id: openwiki-source-72efaf773522f7b91f911aa6
    resource: repo://packages/contracts/src/index.ts
  - id: openwiki-source-5d10950882f028ad5aca1c5a
    resource: repo://packages/mcp/src/agent-client.ts
  - id: openwiki-source-f848d21d1259ea8a4475ce70
    resource: repo://packages/mcp/src/http.ts
  - id: openwiki-source-48e64adac78ef55da9a77613
    resource: repo://packages/mcp/src/manifest.ts
  - id: openwiki-source-6b323d928b46223588024834
    resource: repo://packages/mcp/src/stdio.ts
  - id: openwiki-source-37b91aea9de43fbef05006c8
    resource: repo://packages/mobile/package.json
  - id: openwiki-source-82d4db8d40dd1ac75a91ce88
    resource: repo://packages/mobile/src/components/start/call-911-affordance.tsx
  - id: openwiki-source-349e0e07ed9a0c5aa7638475
    resource: repo://packages/server/app/api/internal/delivery-state/route.ts
  - id: openwiki-source-c768155baa8f12575aa5ade0
    resource: repo://packages/server/db/schema/delivery.ts
  - id: openwiki-source-1e9afe631184b7d98e77f80d
    resource: repo://packages/server/drizzle/migrations/0000_youthful_captain_stacy.sql
  - id: openwiki-source-14bf69bac4ea36481c0d6c22
    resource: repo://packages/server/drizzle/migrations/0029_drop_blanket_delete_ban.sql
  - id: openwiki-source-bee60c9b4c287bef66146f20
    resource: repo://packages/server/lib/agents/gateway.ts
  - id: openwiki-source-64c9ae3b0f9a1d457317cf1b
    resource: repo://packages/server/lib/agents/human-only.test.ts
  - id: openwiki-source-e9ba3ba5d386919c0f0cf2bc
    resource: repo://packages/server/lib/capabilities/engine.ts
  - id: openwiki-source-de1bde246bafeeed5ea06e1e
    resource: repo://packages/server/lib/capabilities/events.test.ts
  - id: openwiki-source-d85794b7dd28b47496319ae9
    resource: repo://packages/server/lib/capabilities/events.ts
  - id: openwiki-source-3fb9bd306824f157d27d6737
    resource: repo://packages/server/lib/notify/dispatcher.ts
  - id: openwiki-source-be80b8bb0c3f3a4106e1484a
    resource: repo://packages/server/package.json
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
  - id: openwiki-source-5983cedf1dd4ba28fd2a5ef7
    resource: repo://scripts/ops/sms-registration/package.json
  - id: openwiki-source-f779bc63032065a704cb1bdf
    resource: repo://workers/README.md
generated: { by: "openwiki/0.9.0", at: "2026-12-28T08:06:27.130Z" }
---

# PSD EOC architecture overview

PSD EOC is an open-source emergency notification and operations platform for school districts: staff activate an incident or drill, the platform notifies staff over push, email and SMS, staff collaborate in a live event room, and everything is retained as an append-only record. It **notifies and documents; it never contacts emergency services** (call 911 first). Any district runs it on its own AWS account and Google Workspace, so nothing district-specific may be a literal in source (see [configuration and readiness](../operations/configuration-and-readiness.md)).

## Workspaces and what each owns

Bun workspaces are declared in the root [`package.json`](../../package.json#L12-L21): `packages/*`, `workers`, `infra`, `infra/gcp`, `infra/lambda/*`, `scripts`, `scripts/ops`, `scripts/ops/*`. The root package is private ([line 10](../../package.json#L10)) and pins `bun@1.4.2` as its package manager ([line 11](../../package.json#L11)). The root devDependencies pin `typescript` to `6.0.3` ([line 73](../../package.json#L73)); the `scripts/ops/sms-registration` workspace pins the same version ([line 20](../../scripts/ops/sms-registration/package.json#L20)). The root `typecheck` script runs `verify:workspaces` and then `typecheck` in every workspace ([line 30](../../package.json#L30)). Ownership table follows `docs/ARCHITECTURE.md`, verified against the tree.

| Workspace | Owns | Must not own | Wiki page |
| --- | --- | --- | --- |
| `packages/contracts` | Zod schemas, capability catalog, human-only registry, agent-key grant allowlist, worker batch/attempt contracts | DB or provider code | [capability engine](capability-engine.md) |
| `packages/server` | Next.js 16 web (`app/`), REST, capability engine and repositories (`lib/`), Drizzle schema and migrations (`db/`, `drizzle/`), outbox | Parallel domain types; provider sends from UI routes | [event lifecycle](../domain/event-lifecycle-and-activation.md), [data model](../domain/data-model.md) |
| `packages/mobile` | Expo SDK 57 app for iOS and Android | Business-rule forks, offline real actions | [mobile app](../integrations/mobile-app.md) |
| `packages/mcp` | MCP adapter (stdio and Streamable HTTP) over the agent REST API | DB/provider access, human-only actions | [agent API and MCP](../integrations/agent-api-and-mcp.md) |
| `workers` | Email, SMS and push channel workers plus shared at-least-once processing | Activation authority, recipient reconstruction | [channel workers](../integrations/channel-workers.md) |
| `infra` | AWS CDK stack, Lambdas (`infra/lambda/*`), monitoring, GCP Terraform (`infra/gcp`), AWS Terraform roots for the partner responder pool (`infra/terraform/stateful`) and the CI state bootstrap (`infra/terraform/state-bootstrap`), plus the Terraform CI workflow (`.github/workflows/terraform.yml`) | Tenant identity in source | [infrastructure](../operations/infrastructure.md) |
| `scripts` | Test gate, doc/config verifiers, operator tooling (`scripts/ops`) | Unattended live-provider writes | [verification](../testing/verification-and-testing.md) |

The server pins `next` at `16.5.3` ([`packages/server/package.json` line 30](../../packages/server/package.json#L30)), and its `typecheck` script runs `next typegen` before `tsc --noEmit` ([line 14](../../packages/server/package.json#L14)). The mobile app pins `expo` to `~57.0.33` ([`packages/mobile/package.json` line 46](../../packages/mobile/package.json#L46)).

## Runtime topology

Every mutation enters through the one server capability engine. The web pages, the mobile app's REST calls, and the agent REST API (which the MCP adapter wraps) all reach the engine. The engine writes the event and its notification intent to PostgreSQL, and the outbox row it writes in the same transaction is what hands the notification to the delivery pipeline. Channel workers never call the engine's capabilities; they record delivery evidence only through a narrow internal route.

```mermaid
flowchart LR
  Web["Next.js web pages"] --> Engine
  Mobile["Expo mobile app"] -->|"REST /api"| Engine
  Agent["Agent REST and MCP"] -->|"scoped API key"| Engine
  Engine["Capability engine: authorize, idempotency, audit"] --> DB[("Aurora PostgreSQL")]
  Engine -->|"same transaction"| Outbox[("outbox table")]
  Outbox -->|"post-commit poll"| Dispatcher["Outbox dispatcher"]
  Dispatcher --> DQ[["Delivery SQS queue"]]
  DQ --> Router["delivery-router Lambda"]
  Router --> CQ[["Email, push and SMS queues"]]
  CQ --> Workers["Channel workers"]
  Workers -->|"delivery-state writeback"| Route["Internal delivery-state route"]
  Route --> DB
  Workers --> Providers[("SES, AWS EUM SMS, Expo push")]
```

Caption: one capability engine owns every mutation; the outbox carries an authorized notification from the database to the queues, and workers append delivery evidence only through the internal delivery-state route.

Details: [notification pipeline](../domain/notification-pipeline.md), [event lifecycle](../domain/event-lifecycle-and-activation.md).

### Activation flow across systems

A real incident needs a human confirmation. The sequence below shows that path; a synthetic drill follows the same handoff but needs no human confirmation.

```mermaid
sequenceDiagram
  participant Human as Authenticated human
  participant App as Web or mobile app
  participant Engine as Capability engine
  participant DB as Aurora PostgreSQL
  participant Disp as Outbox dispatcher
  participant DQ as Delivery queue
  participant Router as delivery-router
  participant CQ as Channel queues
  participant Worker as Channel worker
  participant Prov as Provider
  participant Route as Internal delivery-state route
  Human->>App: confirm activation
  App->>Engine: start-event with confirmation id
  Engine->>Engine: authorize and consume confirmation once
  Engine->>DB: one transaction writes event, transition, journal, intent and outbox
  Engine->>Disp: poll outbox after commit
  Disp->>DQ: one batch send carrying every channel batch
  DQ->>Router: deliver batch
  Router->>CQ: forward each batch to its channel queue
  CQ->>Worker: deliver attempt work
  Worker->>Prov: send rendered copy with attempt id
  Worker->>Route: write attempt and evidence
  Route->>DB: persist delivery state
```

Caption: a real activation is accepted and committed before any queue send; the post-commit poll is best-effort and a missed row stays pending in the outbox.

How the handoff behaves in source:

1. The event capability's transaction writes the event, its transition, journal entry, notification intent, and outbox row together. The test named `persists activation acceptance as one atomic event, transition, journal, intent, and outbox bundle` asserts this bundle ([events test](../../packages/server/lib/capabilities/events.test.ts)).
2. When an event capability produces a notification intent, the event runtime calls `pollOutbox` after the commit. That hook never rolls back or throws; a failure leaves the row pending. It is the only server caller of `pollOutbox`, so a row the hook misses waits for a later event capability to poll it ([events runtime](../../packages/server/lib/capabilities/events.ts), [dispatcher](../../packages/server/lib/notify/dispatcher.ts)).
3. `dispatchOutbox` claims the row, sends the batches to SQS outside any database transaction, and then finalizes under a lease fence. A failed handoff is recorded as retryable or terminal, and an ambiguous handoff is recorded as `unknown` rather than assumed sent ([dispatcher](../../packages/server/lib/notify/dispatcher.ts)).
4. The delivery-router Lambda reads only the `channel` field, forwards each message body unchanged to its channel queue, and reports failures per message. A batch it cannot route is not retried and goes to the dead-letter path after the configured receives ([router](../../infra/lambda/delivery-router/index.mjs)).
5. Channel workers process attempts with at-least-once semantics, and they write evidence only through the internal route ([channel workers](../../workers/README.md)).

## Rules that shape every change

Source of truth is `AGENTS.md` (the product owner's session instruction outranks it, except for the four human-only items). Each rule below states where the source enforces it.

### Automation never does

No agent, script, scheduled job, webhook, link preview, or test may start a real incident, send a real notification to a real person, issue a real all-clear, or close a real event. These four actions require an authenticated human acting in the app, because a false emergency alert to district staff cannot be taken back. The enforcement is layered:

- **Registry.** `packages/contracts/src/human-only.ts` defines exactly the four IDs `start-real-incident`, `send-real-notification`, `all-clear`, and `close-real-event`.
- **Derivation.** `deriveHumanOnlyActionIds` maps a staff-roster lifecycle to those IDs: `start-event` on the staff roster requires `send-real-notification`, plus `start-real-incident` for an incident; `all-clear-event` on the staff roster requires `all-clear` and `send-real-notification`; `close-event` on a staff-roster incident requires `close-real-event`. A synthetic roster derives no protected ID, which is why automated drills and mock fixtures stay safe ([capability catalog](../../packages/contracts/src/capability-catalog.ts)).
- **Engine.** `resolveHumanActionRequirement` refuses a non-human actor for any staff-roster lifecycle. `authorizeExecution` refuses a non-human actor whenever the derived requirement is non-empty with `HUMAN_ONLY_REQUIRED`, and then requires a current human confirmation that is consumed exactly once ([engine](../../packages/server/lib/capabilities/engine.ts)).
- **Agent gateway.** An attempt to call a protected action through agent REST is routed to its capability and refused by the engine. The attempt is audited as a `human-only-rejection`, not silently dropped ([gateway](../../packages/server/lib/agents/gateway.ts)).
- **MCP.** The MCP tool manifest refuses to expose any protected action as a tool, and the MCP client refuses those IDs locally before it builds a request ([manifest](../../packages/mcp/src/manifest.ts), [agent client](../../packages/mcp/src/agent-client.ts)).
- **Workers.** A channel worker may record delivery attempts and hand rendered copy to one provider; it never starts, reactivates, all-clears, or closes an event ([workers README](../../workers/README.md)).

### Real versus drill never blurs

- The database constraint `notification_intents_classification` pairs an incident with the `real` template mode and a staff or partner roster, a drill with the `drill` mode and a staff or synthetic roster, and a test with the `drill` mode and a synthetic roster ([delivery schema](../../packages/server/db/schema/delivery.ts)).
- A rendered message carries `[INCIDENT]` for real traffic and `[DRILL]` for drill traffic, and the contracts reject the opposite marker ([event-type contracts](../../packages/contracts/src/event-type.ts)).
- A database trigger, `psd_eoc_guard_event_mutation`, refuses any change to an event's identity and real/drill classification after creation ([migration 0000](../../packages/server/drizzle/migrations/0000_youthful_captain_stacy.sql)).
- Channel workers send the exact rendered message and never re-render it or infer classification from editable text ([workers README](../../workers/README.md)).

### Append-only and retained records

- Migration 0000 first attached a `BEFORE DELETE` guard, `psd_eoc_reject_delete`, to every public table. Migration 0029 (`0029_drop_blanket_delete_ban`) removed that blanket guard and drops the function, because it had stranded a production deployment by blocking removal of a bad configuration row. Append-only protection is therefore now targeted: specific immutability triggers on retained record tables, not a database-wide DELETE ban ([migration 0000](../../packages/server/drizzle/migrations/0000_youthful_captain_stacy.sql), [migration 0029](../../packages/server/drizzle/migrations/0029_drop_blanket_delete_ban.sql)).
- Event lifecycle fields are the only ones a trigger lets change after creation: status, the pinned roster snapshot, and the activation, all-clear, reactivation, and close timestamps and authorization. Corrections are superseding entries rather than edits.
- Applied migrations are preserved byte-for-byte and no down migration is run or written; `AGENTS.md` states this policy.
- The records-retention policy in `docs/ARCHITECTURE.md` is `record-retention: all`, with automated disposition, deletion, purge, retention timers, lifecycle rules, and down migrations all prohibited. Until a separately approved disposition design exists, every event, journal entry, audit fact, delivery fact, and export is retained.

### Deny by default, scoped by role and facility

Every capability is authorized on the server, scoped by role and facility. The engine checks the principal kind and the request source against the capability's invocation policy before any handler runs, and a partner session may execute only the partner allowlist (`PARTNER_CAPABILITY_IDS` in `packages/contracts/src/partner-capabilities.ts`), refused with the same generic `CAPABILITY_INVOCATION_DENIED` any other principal receives ([engine](../../packages/server/lib/capabilities/engine.ts)). Partners sign in through their own identity provider and never hold a staff role, so partner access never widens the staff capability set ([docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md), "Partner access"). A facility outside the caller's scope is refused with `CAPABILITY_SCOPE_DENIED`. Client visibility is never an authorization control.

### Staff data only, no real data in the repository

- The product is staff-only: no student rosters, schedules, locations, guardian data, or reunification data ([AGENTS.md](../../AGENTS.md)). A change to that scope is the product owner's decision.
- No secrets or real contact data are committed; test fixtures use invented districts, schools, and people. District identity, AWS account IDs, and similar values are configuration, not source literals.

### Provider truth is not overstated

Provider acceptance, delivery, and human receipt are separate facts. `provider-accepted` is not `delivered`, and ambiguous outcomes stay `unknown` rather than being resent ([workers README](../../workers/README.md)).

### Contracts first, one capability layer, both mobile stores

- Cross-package domain types and capability signatures are defined in `packages/contracts` first. Web, mobile, REST, and MCP mutations go through the server capability engine, and no side-door mutation path may exist ([AGENTS.md](../../AGENTS.md), [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md)).
- Behavior, copy, and flow changes for iOS and Android ship together and are verified on both with `bun packages/mobile/e2e/run.ts ios` and `android`.
- Bun is the only package runner; npm, npx, and node are not used.

### Deployment authority

Deployment follows psd-dev-standards 08. The CDK stack deploys only through one human-run command, `bun run --cwd infra deploy -- PsdEoc`, from a locally authenticated, short-lived AWS session; no workflow deploys it, and agents prepare the pinned worktree and `cdk diff` but never run the deploy ([infra README](../../infra/README.md)). Terraform roots are meant to apply only from CI behind the GitHub `production` environment approval, through an OIDC role pinned to that environment. Per `infra/README.md`, that pipeline is phase 1 of the migration plan and does not exist yet, so nothing applies the stateful Terraform root today. Current deployed state is kept only in the readiness register, not in this page ([infrastructure](../operations/infrastructure.md#deploy-model-and-ordering), [Terraform state bootstrap and CI](../operations/terraform-ci-pipeline.md)).

Inside the stack, the database cluster and the delivery path are defined as follows. The stack creates an Aurora `DatabaseCluster`, one SQS queue pair per channel (delivery, SMS, SMS receipt, push, plus the email pair), each with a dead-letter queue and SQS-managed encryption, and the `DeliveryRouter` Lambda with reserved concurrency of 5, a batch size of 10, and `reportBatchItemFailures` enabled ([stack](../../infra/src/stack/psd-eoc-stack.ts)). The App Runner service that serves the application is defined in the same stack.

## Change navigation

- Start with the page for the area, then `packages/contracts/src` for the schema.
- A new cross-package capability touches: contracts schema and `capability-catalog.ts` → server registration/handler → route in `packages/server/app` → consumers (mobile `src/lib`, MCP `manifest.ts`, workers). See [capability engine](capability-engine.md) for the full surface.
- Narrow check: `bun run --cwd packages/server typecheck` (or the workspace touched). `AGENTS.md` names `bun run check` as the complete gate ([root `check` script](../../package.json#L62)); it runs against a test database started with `bun run test:db:start`, and `bun run test:unit` is only a database-free diagnostic subset (see [verification](../testing/verification-and-testing.md)).
