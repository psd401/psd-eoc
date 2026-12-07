---
type: Architecture
title: Capability engine
description: How every PSD EOC action is declared once in packages/contracts, authorized and audited server-side by the capability engine (three execution tiers, deny-by-default invocation policy, facility scope, human-only confirmation), extended through REST, MCP, mobile and workers, and narrowed for partner sessions by an explicit allowlist.
tags: [capabilities, authorization, audit, idempotency, human-only, partner-access]
openwiki:
  roles: [architecture, domain]
  change_kinds: [public-api, lifecycle, authorization]
  source_paths:
    - packages/contracts/src/capability-catalog.ts
    - packages/contracts/src/capability.ts
    - packages/contracts/src/capability-derived-registry.ts
    - packages/contracts/src/human-only.ts
    - packages/contracts/src/partner-capabilities.ts
    - packages/server/lib/capabilities/engine.ts
    - packages/server/lib/capabilities/admin.ts
    - packages/server/lib/http/human-route.ts
    - packages/server/lib/audit
  symbols: [executeAuditedCapabilityTransaction, executeAuthorizedCapabilityQuery, invokeAuthorizedCapabilityHandler, executeRepositoryAuditedOidcCompletion, registerCapabilityHandler, HUMAN_ONLY_ACTION_IDS, resolveHumanCapabilityInvocation, ServerCapabilityRegistration, PARTNER_CAPABILITY_IDS, partnerAllowlistPermits, assertInvocationAllowed, withAdminRefusal]
  test_paths:
    - packages/server/lib/capabilities/engine.test.ts
    - packages/server/lib/capabilities/execution-boundary.test.ts
    - packages/contracts/src/human-only-agent-surface.test.ts
    - packages/contracts/src/partner-capabilities.test.ts
    - packages/server/app/nav/primary-nav-model.test.ts
    - packages/server/lib/audit/human-only.test.ts
  validation_commands: [bun test packages/server/lib/capabilities/execution-boundary.test.ts packages/server/lib/capabilities/engine.test.ts packages/contracts/src/partner-capabilities.test.ts]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:07:26.159Z
sources:
  - id: openwiki-source-f3797d6b13bab046eabc34da
    resource: repo://packages/contracts/src/capability-catalog.ts
  - id: openwiki-source-3039039130e76c31da36458d
    resource: repo://packages/contracts/src/capability-derived-registry.ts
  - id: openwiki-source-9eefd17ac029a9f2130e1d7c
    resource: repo://packages/contracts/src/capability.ts
  - id: openwiki-source-834d5f499c73f379a0373979
    resource: repo://packages/contracts/src/human-only-agent-surface.test.ts
  - id: openwiki-source-5cc19039a2a3fd12c19a62a0
    resource: repo://packages/contracts/src/human-only.ts
  - id: openwiki-source-be69882e38990c4336de11ed
    resource: repo://packages/contracts/src/partner-capabilities.test.ts
  - id: openwiki-source-bf21987539ac49cb1fedff1d
    resource: repo://packages/contracts/src/partner-capabilities.ts
  - id: openwiki-source-5d10950882f028ad5aca1c5a
    resource: repo://packages/mcp/src/agent-client.ts
  - id: openwiki-source-345b750bf39f03a0f109321c
    resource: repo://packages/server/app/(app)/start/_lib/http.ts
  - id: openwiki-source-29c4575ab6df3bf9b2b33c87
    resource: repo://packages/server/app/api/agent/v1/capabilities/%5BcapabilityId%5D/route.ts
  - id: openwiki-source-bee60c9b4c287bef66146f20
    resource: repo://packages/server/lib/agents/gateway.ts
  - id: openwiki-source-9462c220c616c7e2293cd31c
    resource: repo://packages/server/lib/audit/hash-chain.test.ts
  - id: openwiki-source-b0462baba0da8c91e2c50da7
    resource: repo://packages/server/lib/audit/human-only.test.ts
  - id: openwiki-source-1dd144ea79725a7b7ba5587f
    resource: repo://packages/server/lib/audit/human-only.ts
  - id: openwiki-source-7486925151908ed037e4fa8e
    resource: repo://packages/server/lib/capabilities/admin.ts
  - id: openwiki-source-d9f86bf25756427b854b8eff
    resource: repo://packages/server/lib/capabilities/engine.test.ts
  - id: openwiki-source-e9ba3ba5d386919c0f0cf2bc
    resource: repo://packages/server/lib/capabilities/engine.ts
  - id: openwiki-source-1b505020d602effed7301692
    resource: repo://packages/server/lib/capabilities/event-types.ts
  - id: openwiki-source-de1bde246bafeeed5ea06e1e
    resource: repo://packages/server/lib/capabilities/events.test.ts
  - id: openwiki-source-d85794b7dd28b47496319ae9
    resource: repo://packages/server/lib/capabilities/events.ts
  - id: openwiki-source-e038539bcb4e439ddd406f19
    resource: repo://packages/server/lib/capabilities/execution-boundary.test.ts
  - id: openwiki-source-b208ba9ba45dbecbb1fffbda
    resource: repo://packages/server/lib/capabilities/start.ts
  - id: openwiki-source-a169cd9da74400d157c5e936
    resource: repo://packages/server/lib/capabilities/unexpected-failure.test.ts
  - id: openwiki-source-4d932c445f2854448f2dfcdc
    resource: repo://packages/server/lib/http/human-route.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:07:26.159Z" }
---

# Capability engine

**Consult this page** when adding or changing any action (web, mobile, REST, MCP, worker, scheduled job), touching authorization, idempotency, audit, partner access, or anything near the four human-only actions.

The capability engine is the one server layer that every state-changing or data-reading action passes through. [AGENTS.md](../../AGENTS.md) sets the rules it enforces: contracts first, one capability layer with no side-door mutation path, and deny-by-default server-side authorization. The sections below describe how the code keeps those rules.

Authorization is deny by default and enforced on the server. Every protected invocation is scoped by facility and by role, and no decision depends on client-only gating: the web and mobile UI hide controls for usability, but the engine refuses the same invocation regardless of what was rendered.

**No side-door mutation path.** Every mutation reaches the database through a capability registration executed by the engine:

- Web and mobile route handlers under `packages/server/app` authenticate, then delegate to the runtimes in `packages/server/lib/capabilities` (for example `start.ts` and `events.ts`). The route code does not write domain rows itself, and no route under `app/` calls a repository directly for a mutation.
- REST and MCP both go through the agent gateway: the MCP client calls the agent REST API at `/api/agent/v1/capabilities/[capabilityId]`, and the gateway authenticates the key, applies its grant, and dispatches to the canonical implementation.
- Workers, jobs and webhooks use the lower-tier invocation primitive only from the production allowlist that `execution-boundary.test.ts` pins; any new consumer must be added to that test deliberately.
- A diagnostics route that writes only to the operational log is not a domain mutation.

## The model

1. **Declare once** in `packages/contracts/src/capability-catalog.ts`. `canonicalCapability()` fixes a capability's `id`, `operation` (`query`/`mutation`), `safetyEffect`, `invocationPolicy` (which `InvocationSource`s—`web`, `mobile`, `agent-rest`, `mcp`, `worker`, `scheduled-job`, `webhook`—and actor kinds `human`/`agent`/`system` may call it), `auditPolicy`, and input/output Zod schemas. Queries cannot carry a mutation effect; mutations must audit every outcome; any non-`none` safety effect gets the `central` human-action policy. Routes, tools and workers cannot redeclare these.
2. **Derived views** (`capability-derived-registry.ts`, `installCapabilityViews`) produce mutation/query/agent-grantable ID sets. Views are installed once and cannot be replaced; the agent-key allowlist must be a subset of the derived agent vocabulary or installation fails. The PostgreSQL enums for mutation IDs and agent grants mirror them (`mutationOrderAfter`/`agentGrantOrderAfter` give stable insertion order; see [data model](../domain/data-model.md)).
3. **Register a server handler** (`ServerCapabilityRegistration` in `packages/server/lib/capabilities/*.ts`, e.g. `startEventRegistration` in `events.ts`): `resolveFacilityId`, optional `resolveSafety` (supplies real/drill kind, roster population and `consequenceDigest`), `canonicalizeIdempotencyInput`, and the transactional `handler`.
4. **Adapters** (Next route handlers under `packages/server/app`, the agent gateway, MCP) authenticate, parse bounded input, and delegate. Human routes use `packages/server/lib/http/human-route.ts` (`executeHumanRoute`, `readBoundedJson`, `parseMutationMetadata`, `IDEMPOTENCY_KEY_HEADER`) and `resolveHumanCapabilityInvocation` in `engine.ts`, which turns an authenticated session into a server-owned `TrustedCapabilityInvocation` (web gets a CSRF-verified explicit-submit transport; mobile an explicit-submit transport). Business logic stays in `packages/server/lib`, not in `app/`.

## Three execution tiers

| Tier | Symbol | Owns | Who may call |
| --- | --- | --- | --- |
| 1 | `executeAuditedCapabilityTransaction` | authorization, idempotency claim/replay, domain transaction, append-only audit, human-confirmation consumption | every mutation |
| 2 | `executeAuthorizedCapabilityQuery` | the query-only parser and the caller-supplied mandatory authorizer; no transaction, idempotency or engine audit | read-only query adapters whose capability-specific authorizer enforces the same rules |
| 3 | `invokeAuthorizedCapabilityHandler` (contracts) | nothing durable: no transaction, idempotency, audit. It still parses input, resolves protected actions, and runs the mandatory authorizer before the handler | only source-tested boundaries that own their own durable protocol |

Tier-3 production importers are pinned by an allowlist in `packages/server/lib/capabilities/execution-boundary.test.ts` (`LOWER_TIER_PRODUCTION_ALLOWLIST`): the contracts primitive itself (`capability-catalog.ts`), the engine, delivery-state route runtime, roster-sync runtime, SES webhook runtime, notification dispatcher/reconcile/SMS-policy, SMS runtime store, and `scripts/operations/sync-access-membership.ts`. Session replay and OIDC completion have their own allowlists (`SESSION_REPLAY_ENGINE_ALLOWLIST`, `REPOSITORY_AUDITED_OIDC_ALLOWLIST`). OIDC completion is the sole pre-session path (no actor or facility yet): `executeRepositoryAuditedOidcCompletion` accepts only `complete-oidc-sign-in`, used by the browser callback, mobile exchange and app-review sign-in routes ([identity](../domain/identity-and-access.md)). **To add a lower-tier consumer, route it through the audited engine, or deliberately update the allowlist test and `docs/ARCHITECTURE.md` together.**

## Authorization layers

A protected invocation passes these checks in order. Each is enforced server-side; none depends on what a client renders.

1. **Trusted invocation and input.** `preflightCapabilityInvocation` validates the server-built invocation (actor, scope, request ID, timestamps, transport), parses the input against the catalog schema, and checks the mutation envelope. Query capabilities that carry mutation metadata are refused. This runs before any transaction opens.
2. **Invocation policy (deny by default).** `assertInvocationAllowed` refuses unless the principal kind and the invocation source are both listed in the capability's `invocationPolicy`. Every refusal is the same `CAPABILITY_INVOCATION_DENIED` 403, which does not name the role.
3. **Partner allowlist.** A session whose scope carries `partner: true` is refused unless the actor is human and the ID is in `PARTNER_CAPABILITY_IDS` (see [Partner sessions](#partner-sessions-and-the-allowlist)).
4. **Facility scope.** `authorizeExecution` calls the registration's `resolveFacilityId` and refuses with `CAPABILITY_SCOPE_DENIED` when a resolved facility lies outside the authenticated scope. `scopeAllowsFacility` admits a district-wide scope, admits listed facilities, and admits campus facilities only for registrations that declare `campusParticipation`. A registration that resolves no facility (`null`) passes this engine check, so such a handler or store must scope its own results. `list-facilities` does this by passing the scope into its store query.
5. **Role.** The engine does not check roles generically. Role is scoped by the registration or store, which is why every capability must state its role rule. A registration or its store does. Admin capabilities require the `admin` role through `requireAdministrator` in `packages/server/lib/capabilities/admin.ts`. The event lifecycle deliberately does not: authenticated humans may all-clear regardless of staff or admin role (`events.test.ts`, `allows authenticated humans to all-clear independently of staff or admin role`). Any new capability must therefore state its role rule explicitly in its registration or store.
6. **Human-only requirement and confirmation** (for protected actions only). See the next section.

## Human-only actions and confirmation

`HUMAN_ONLY_ACTION_IDS` in `packages/contracts/src/human-only.ts` is `start-real-incident`, `send-real-notification`, `all-clear`, `close-real-event`. Additions need a safety-policy change, not a local fork. `deriveHumanOnlyActionIds` in `packages/contracts/src/capability-catalog.ts` derives the required IDs from a capability's safety effect and the central safety resolution: only a staff-roster resolution yields action IDs, so a real start yields `send-real-notification` (plus `start-real-incident` for an incident), an all-clear yields `all-clear` and `send-real-notification`, and closing an incident yields `close-real-event`. A drill or other non-staff resolution yields none. The central resolver, not the handler, classifies authoritative event and roster state. `resolveHumanActionRequirement` refuses any non-human actor against a staff roster before the handler can run; that refusal surfaces as a 403 `HUMAN_ONLY_REQUIRED`. The registry itself is the four-ID `HUMAN_ONLY_ACTION_IDS` constant, and AGENTS.md lists the same four actions as ones that no agent, script, scheduled job, webhook, link preview or test may perform.

```mermaid
sequenceDiagram
  participant H as Authenticated human (web or mobile)
  participant R as Route (human-route.ts)
  participant E as Engine (audited transaction)
  participant DB as PostgreSQL
  H->>R: preview request (consequence)
  R->>E: create-activation-preview / lifecycle preview
  E->>DB: persist preview with consequenceDigest
  H->>R: confirm + Idempotency-Key
  R->>E: start-event / all-clear-event / close-event + humanConfirmationId
  E->>E: preflight: transport, session, connectivity epoch, idempotency
  E->>DB: lock + consume confirmation (digest, actions, session, epoch, age)
  E->>DB: handler + audit append + outbox in one transaction
  E-->>R: result (or audited denial)
```

Caption: a protected mutation only commits when a still-valid confirmation matching the exact consequence digest is consumed in the same transaction as the domain write and audit.

Invariants (see `engine.ts` confirmation checks and tests `rejects missing, mismatched, expired, and consumed confirmations before the handler`, `rechecks confirmation expiry against the authoritative transaction clock after lock waits`, `consumes confirmation and atomically records protected success audit evidence`, `rejects agent and system attempts at a staff-protected action and audits the human-only boundary`):

- Confirmation must match capability ID, confirming user, session, connectivity epoch, `consequenceDigest`, and `actionIds`. A confirmation that is not in the `issued` state is refused as already used. The lifetime `HUMAN_CONFIRMATION_MAX_AGE_SECONDS` (5 min, `packages/contracts/src/capability.ts`) is checked against the transaction clock after lock waits, and the record is consumed in the same transaction as the write.
- Synthetic (drill/test, `rosterPopulation` not `staff`) activations record `synthetic-training` authorization and need no human confirmation; real staff activations record `human-confirmed`.
- Idempotency: same key + different canonical input is rejected; replay returns the stored result without re-running the handler, is audited under the fresh request ID, and **re-authorizes facility scope** before returning (`reauthorizes facility scope before returning an idempotent replay`).
- Agents never execute protected actions. The agent gateway in `packages/server/lib/agents/gateway.ts` maps each protected action ID to its underlying lifecycle capability (`protectedActionCapability`) only so it can classify and refuse the request: a protected-action alias is refused with `HUMAN_ONLY_REQUIRED` even when the key holds no grant, and the gateway appends a denial audit before it refuses ([agent API](../integrations/agent-api-and-mcp.md)).
- A separate minimized helper, `rejectHumanOnlyAgentCapability` in `packages/server/lib/audit/human-only.ts`, appends a `human-only-rejection` fact before returning its 403, and fails closed if that append fails.

## Failure, audit and logging semantics

- Every capability execution that runs through `executeAuditedCapabilityTransaction` writes a canonical audit fact per outcome: success, denial, or failure. Mutations must audit every outcome. Queries on that path default to every outcome, and the catalog may declare a reduced success policy only for the room-sync query, which the catalog test names as the sole reduced-success-audit query (`catalogs room sync as the sole human-interactive reduced-success-audit query`). Read-only queries dispatched through `executeAuthorizedCapabilityQuery` are not written to the ledger by the engine, so audit expectations for a query depend on which entry point it uses.
- A success fact is appended inside the same transaction as the write. A denial or failure that rolls the transaction back is appended through `store.appendCapabilityAudit` after the rollback. If that audit write itself fails, the caller receives `PERSISTENCE_CONFLICT` as a retryable 500 instead of an unaudited denial.
- An unexpected error is converted to `INTERNAL_ERROR` with reason `PERSISTENCE_CONFLICT`. The response says nothing about cause. The log line carries only the error name and a bounded, value-free message: database refusals name the SQLSTATE, table and constraint, and schema refusals name field paths (`unexpected-failure.test.ts`).
- Every outcome emits one structured `capability-outcome` log line, including expected denials. This matters because the audit table is not readable during an incident.
- Idempotency: a mutation claims its key before the handler runs. An in-progress or previously failed key is refused, and a key reused for a different request is refused as a mismatch. Eight capability IDs (`REPOSITORY_OWNED_MUTATION_CAPABILITY_IDS`: session refresh and revoke, event-type draft and publication lifecycle, and agent key issue and revoke) keep their repository-owned durable protocol. They still run through the engine's authorization and audit, and the exact list is pinned by a test.

## Partner sessions and the allowlist

A partner session is a human principal whose server-resolved scope carries `partner: true`; partner sign-in sets it, whether the partner signed in on the web or in the native app and by code or passkey ([partner web sign-in](../domain/partner-sign-in.md)). `assertInvocationAllowed` in `packages/server/lib/capabilities/engine.ts` refuses such an invocation unless the actor is human and the capability ID is in `PARTNER_CAPABILITY_IDS` (`packages/contracts/src/partner-capabilities.ts`). It runs in `preflightCapabilityInvocation` and in the audited paths, before the mutation envelope and the role and facility checks.

```mermaid
flowchart TD
  A[Capability invocation] --> B{Principal kind and source allowed by the invocation policy?}
  B -- no --> D[Refuse CAPABILITY_INVOCATION_DENIED 403]
  B -- yes --> C{scope.partner is true?}
  C -- no --> E[Later checks: envelope, role, facility scope, idempotency]
  C -- yes --> F{Human actor and ID in PARTNER_CAPABILITY_IDS?}
  F -- no --> D
  F -- yes --> E
```

Caption: the partner allowlist only narrows. The check is skipped for any scope without `partner: true`, and a partner invocation that passes it still faces every ordinary check after it.

- **The refusal is generic.** A partner gets the same `CAPABILITY_INVOCATION_DENIED` (403, "This authenticated principal cannot invoke the capability.") as any other refused principal, so it never names the role.
- **Interfaces hide what the engine would refuse** with `partnerAllowlistPermits(scope, capabilityId)` (contracts, not an authorization). Consumers: `NavDestination.capabilityId` and `navigationDestinationsFor` in `packages/server/app/nav/primary-nav-model.ts`; the events list in `app/(app)/page.tsx`; the event room's summary export link in `app/(app)/events/[id]/page.tsx`; the Records and start gates in `app/(app)/records/_lib/session.ts` and `app/(app)/start/_lib/session.ts`, which redirect a partner to `/`; and `viewerManagesLifecycle` in `syncEventRoomRegistration` (`lib/capabilities/event-room.ts`).
- **Admin pages stay renderable.** `withAdminRefusal` in `packages/server/lib/capabilities/admin.ts` converts only the engine's generic `CAPABILITY_INVOCATION_DENIED` refusal into an `AdminCapabilityError` with status 403 inside `executeAdminQueryCapability` and `executeAdminMutationCapability`, so an admin page shows its non-administrator view instead of a server error. Other engine errors pass through unchanged.
- **Partner facility scope** is resolved separately by `partnerFacilityScope` in `lib/auth/partner-admission.ts`: every non-isolated facility, never an isolated one. Event-room reads of an isolated facility's drill are refused for a partner (see the test table below).

**Extend the allowlist** only by adding a registered capability ID to `PARTNER_CAPABILITY_IDS` and updating the exact-allowlist test in the same change, as `docs/ARCHITECTURE.md` requires. A new navigation destination must declare its `capabilityId` (the type requires it).

Web-only administration that concerns partners but is never partner-facing stays off the list by omission. The partner alert settings pair, `get-partner-alert-settings` and `set-partner-alert-settings`, uses the web-administration policy and is named in the partner test's `NEVER_PARTNER` list; see [partner alert settings](../domain/partner-alert-settings.md).

Focused tests, by behavior:

| Behavior | Test (find by name) |
| --- | --- |
| Every capability and human transport is refused off the allowlist for a partner, staff are unchanged | `packages/server/lib/capabilities/engine.test.ts`: `refuses every capability off the partner allowlist on every human transport` |
| The allowlist is exactly what the interfaces show | `packages/contracts/src/partner-capabilities.test.ts`: `interfaces hide exactly what the allowlist refuses a partner` |
| Partner navigation shows only allowlisted destinations | `packages/server/app/nav/primary-nav-model.test.ts`: `a partner sees only destinations whose capability the partner allowlist admits` |
| Partner event room: no lifecycle control, no summary export | `packages/server/app/(app)/events/[id]/event-room.test.tsx`: `offers a partner no lifecycle control and no summary export`; `packages/server/lib/capabilities/event-room.database.test.ts`: `tells a partner the event is theirs to follow, not to end` |
| Partner read of an isolated facility's drill is refused on web and mobile | `packages/server/lib/capabilities/event-room.database.test.ts` (needs `TEST_DATABASE_URL`): `a drill at an isolated facility is invisible to a partner` |
| Admin page renders its refusal, not a 500 | `packages/server/app/(admin)/access/partner-capabilities.database.test.ts` (needs `TEST_DATABASE_URL`): `a partner session gets the admin refusal its page renders, not a server error` |

Validation: `bun test packages/contracts/src/partner-capabilities.test.ts packages/server/app/nav/primary-nav-model.test.ts packages/server/lib/capabilities/engine.test.ts`. The browser flow `packages/server/e2e/partner-event-participation.flow.ts` exercises the partner surface in a browser and is conditional: run it only for changes to navigation, the events list, the event room, or the admin route guards.

## Audit

The security audit is a hash-chained, append-only ledger (`packages/server/lib/audit`: `canonical.ts` canonical JSON + hash, `writer.ts` `SecurityAuditWriter`, `service.ts` query/verify capabilities, `verification-job.ts`, anchors). Distinct from the operational event journal. The engine hands it a minimized `CapabilityAuditEvent` through the shared persistence boundary. Tables in [data model](../domain/data-model.md); verification and admin page in [media, records and audit](../domain/media-records-and-audit.md). Tests: `hash-chain.test.ts`, `service.test.ts`, `checkpoint.integration.test.ts`.

## Change recipes

**Add a capability.** (1) Schemas in the relevant contracts file; (2) `canonicalCapability(...)` entry in `capability-catalog.ts` with the narrowest `invocationPolicy`; (3) if agent-callable, add to `AGENT_KEY_GRANTABLE_CAPABILITY_IDS` (`agent-key-grants.ts`, must be a subset of the persisted grant enum) and the dispatcher switch in `packages/server/lib/agents/dispatcher.ts`; (4) DB enum migration if the ID joins persisted mutation/grant enums (new migration only; never edit applied ones; `0062_partner_alert_settings.sql` is a recent example that adds one mutation value and its table together); (5) server registration + handler, with its role rule stated explicitly, wired into the runtime factory; (6) route in `app/` or reuse the generic agent route; (7) expose to consumers (MCP `manifest.ts` `MCP_TOOL_IDS`, mobile `lib`, OpenAPI via `agents/openapi.ts`). Tests: `contracts.test.ts`, `capability-derived-views.test.ts`, `human-only-agent-surface.test.ts`, `agents/human-only.test.ts`, `agent-key-grants.test.ts`, `schema-enums.test.ts`. Escalate if the capability can start/notify/all-clear/close a real event: that is the product owner's decision.

**Consumer-boundary check.** Unit tests of a handler do not prove the shipped surface: confirm the ID resolves through the route (`packages/server/app/...`), the agent dispatcher if grantable, and `packages/mcp/src/manifest.ts` if exposed. Narrow: `bun test packages/server/lib/capabilities packages/contracts` plus `bun run --cwd packages/server typecheck`. Full `bun run check` is conditional on cross-package or migration changes.

**Not generated:** no generated mirrors of the catalog exist besides the DB enum migrations (hand-authored SQL under `packages/server/drizzle/migrations`, checked by `migration-chain.test.ts`).

Related: [event lifecycle](../domain/event-lifecycle-and-activation.md) (the main protected consumers), [architecture overview](overview.md).
