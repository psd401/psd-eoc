---
type: Integration
title: Agent REST API, API keys, and the MCP server
description: How AI agents reach PSD EOC through scoped API keys, the agent REST gateway with per-key rate limits, the explicit grant allowlist, the draft-then-human-publish model, and the packages/mcp adapter (stdio and Streamable HTTP) with untrusted-content labeling.
tags: [agents, mcp, api-keys, rest, rate-limit, human-only]
openwiki:
  roles: [integration, architecture]
  change_kinds: [public-api, security, extension]
  source_paths:
    - packages/contracts/src/agent-key-grants.ts
    - packages/contracts/src/agent-api.ts
    - packages/contracts/src/mcp.ts
    - packages/server/lib/agents/gateway.ts
    - packages/server/lib/agents/dispatcher.ts
    - packages/server/lib/agents/keys.ts
    - packages/server/lib/agents/rate-limit.ts
    - packages/server/lib/agents/openapi.ts
    - packages/server/lib/agents/grant-groups.ts
    - packages/server/app/api/agent/v1/capabilities/[capabilityId]/route.ts
    - packages/server/app/(admin)/agents/page.tsx
    - packages/mcp/src/manifest.ts
    - packages/mcp/src/protocol.ts
    - packages/mcp/src/agent-client.ts
  symbols: [AGENT_KEY_GRANTABLE_CAPABILITY_IDS, AgentCapabilityDispatcher, AgentRestGateway, AGENT_RATE_LIMIT_REQUESTS_PER_MINUTE, AGENT_RATE_LIMIT_COSTLY_CAPABILITY_IDS, AGENT_GRANT_GROUPS, MCP_TOOLS, MCP_UNTRUSTED_CONTENT_TOOL_NAMES, IssueAgentApiKeyInputSchema]
  test_paths:
    - packages/contracts/src/agent-key-grants.test.ts
    - packages/contracts/src/human-only-agent-surface.test.ts
    - packages/server/lib/agents/gateway-audit.test.ts
    - packages/server/lib/agents/gateway-rate-limit.test.ts
    - packages/server/lib/agents/dispatcher-audit.test.ts
    - packages/server/lib/agents/keys.test.ts
    - packages/server/lib/agents/openapi.test.ts
    - packages/server/lib/agents/human-only.test.ts
    - packages/mcp/src/protocol.test.ts
    - packages/mcp/src/agent-client.test.ts
  invariants:
    - No agent key can hold start-real-incident, send-real-notification, all-clear or close-real-event; protected aliases are audited denials.
    - The grant vocabulary is one explicit allowlist enforced at every layer; the MCP tool IDs are a compile-time subset.
    - Every issued key has a bounded expiry (required, max 366 days).
    - Past the per-key budget the API returns 429 RATE_LIMITED and never reaches a handler.
  validation_commands: [bun test packages/server/lib/agents packages/mcp packages/contracts/src/agent-key-grants.test.ts]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:07:26.159Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-113d7b841b9764fae2371279
    resource: repo://packages/contracts/src/agent-api.ts
  - id: openwiki-source-942fab8fb0c938a990848170
    resource: repo://packages/contracts/src/agent-key-grants.ts
  - id: openwiki-source-f3797d6b13bab046eabc34da
    resource: repo://packages/contracts/src/capability-catalog.ts
  - id: openwiki-source-834d5f499c73f379a0373979
    resource: repo://packages/contracts/src/human-only-agent-surface.test.ts
  - id: openwiki-source-5cc19039a2a3fd12c19a62a0
    resource: repo://packages/contracts/src/human-only.ts
  - id: openwiki-source-5d10950882f028ad5aca1c5a
    resource: repo://packages/mcp/src/agent-client.ts
  - id: openwiki-source-f848d21d1259ea8a4475ce70
    resource: repo://packages/mcp/src/http.ts
  - id: openwiki-source-48e64adac78ef55da9a77613
    resource: repo://packages/mcp/src/manifest.ts
  - id: openwiki-source-3d583b6aec3fe22b5709c55b
    resource: repo://packages/mcp/src/protocol.ts
  - id: openwiki-source-2c66ed2620feef4bf313a440
    resource: repo://packages/server/app/api/agent/v1/_lib/http.ts
  - id: openwiki-source-8d9ee6f343740825fd5873b9
    resource: repo://packages/server/lib/agents/dispatcher.ts
  - id: openwiki-source-bee60c9b4c287bef66146f20
    resource: repo://packages/server/lib/agents/gateway.ts
  - id: openwiki-source-987b9c867c4efe6530c80a66
    resource: repo://packages/server/lib/agents/grant-groups.ts
  - id: openwiki-source-91fcc39df8286cddfe9b39bb
    resource: repo://packages/server/lib/agents/keys.ts
  - id: openwiki-source-5f2f4916eba07d9ab4d2fcc6
    resource: repo://packages/server/lib/agents/rate-limit.ts
  - id: openwiki-source-e9ba3ba5d386919c0f0cf2bc
    resource: repo://packages/server/lib/capabilities/engine.ts
  - id: openwiki-source-1b505020d602effed7301692
    resource: repo://packages/server/lib/capabilities/event-types.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:07:26.159Z" }
---

# Agent REST API, API keys, and the MCP server

**Consult this page** for anything an AI agent or automation can call: granting a capability to agent keys, adding an MCP tool, changing rate limits, or key issuance. Background: agents are `system`/`agent` principals that can never perform [human-only actions](../architecture/capability-engine.md#human-only-actions-and-confirmation).

```mermaid
flowchart LR
  A[MCP client] -->|stdio or HTTP /mcp| M[packages/mcp tools]
  M -->|PSD_EOC_AGENT_API_KEY| R[POST /api/agent/v1/capabilities/id]
  X[Other agent client] --> R
  R --> G[AgentRestGateway: auth, grant, rate limit]
  G --> D[agents/dispatcher: exhaustive switch]
  D --> C[canonical capability runtimes + audit]
```

Caption: the MCP package is a thin client of the same REST gateway; it never touches the database or a provider.

## Keeping agents away from human-only actions

The repository's "Automation never does" rule in [AGENTS.md](../../AGENTS.md) applies to agents, scripts, scheduled jobs, webhooks, link previews, and tests alike: none may start a real incident, send a real notification to a real person, issue a real all-clear, or close a real event. Those actions require an authenticated human acting in the app. Mocks and synthetic targets are allowed. The registry is `HUMAN_ONLY_ACTION_IDS` in `packages/contracts/src/human-only.ts`, which AGENTS.md makes the single source for the rule.

Four layers keep an agent key from performing those actions.

1. **Grant allowlist.** The four IDs are not in `AGENT_KEY_GRANTABLE_CAPABILITY_IDS`, so no key can be issued with them. Issuance, authentication, the gateway, the admin form, and OpenAPI all read that allowlist.
2. **Gateway refusal.** A protected alias routes to the grantable capability that would reach it (`start-real-incident` and `send-real-notification` to `start-event`, `all-clear` to `all-clear-event`, `close-real-event` to `close-event`). The gateway refuses it with `HUMAN_ONLY_REQUIRED` and writes a `human-only-rejection` audit fact. The route also refuses any agent request that presents a `human-confirmation-id` header.
3. **Capability engine.** Lifecycle capabilities stay grantable only because the engine refuses staff-roster targets to any non-human actor. `deriveHumanOnlyActionIds` maps a staff-roster start, all-clear, or close to its protected action, and `authorizeExecution` throws `HUMAN_ONLY_REQUIRED` when a non-human actor reaches such a requirement. An agent can run these transitions only against the synthetic roster.
4. **Manifest guards.** The MCP manifest rejects any protected ID in a tool input schema or in the serialized manifest, and `human-only-agent-surface.test.ts` fails if a protected ID appears in the grant allowlist, the agent-callable catalog vocabulary, or the agent REST and MCP invocation policy.

## REST gateway (`packages/server`)

The gateway authenticates the key, then dispatches into the same [capability engine](../architecture/capability-engine.md) as web and mobile. There is no side-door mutation path: REST writes reach the canonical runtimes that web and mobile use, and the MCP package reaches state only by calling this REST surface. Key rows live in the identity tables described in [identity and access](../domain/identity-and-access.md), and the draft and activation-preparation capabilities it exposes are explained in [event types and templates](../domain/event-types-and-templates.md) and [event lifecycle and activation](../domain/event-lifecycle-and-activation.md).

- Route: `app/api/agent/v1/capabilities/[capabilityId]/route.ts` → `handleAgentCapability` in `app/api/agent/v1/_lib/http.ts` (route tests: `app/api/agent/v1/routes.test.ts`). OpenAPI document: `app/api/agent/v1/openapi/route.ts` built by `lib/agents/openapi.ts` from the contracts (`AGENT_REST_CAPABILITY_IDS`).
- Route resolution happens before authentication. An ID that is neither a protected alias nor an agent-grantable catalog ID is a 404 and is not audited. A catalog ID the key does not hold (for example `publish-event-type-version`) still reaches authentication and is refused by `authorizeCapability` with an audited `CAPABILITY_NOT_GRANTED`, so withheld capabilities leave a trace instead of vanishing.
- `lib/agents/gateway.ts` (`AgentRestGateway`) runs in two phases. `authorize` authenticates the bearer credential (`keys.ts`, credential marker `psd_eoc_agent_v1_`, verifier stored as a SHA-256 digest, one indexed read per request), charges the per-minute budget, rejects protected aliases, and checks the capability is in the key's effective grants. `executeAuthorized` then parses the request, requires an `Idempotency-Key` for mutations and forbids one on queries, parses input and output with the canonical Zod schemas, and appends one audit fact for every authenticated outcome (`gateway-audit.test.ts`).
- Authentication failures are audited only when the credential is `INVALID_CREDENTIAL`; the audit subject is a digest of the non-secret key prefix, never the full bearer.
- `lib/agents/dispatcher.ts` dispatches an allowlisted ID to the same capability runtimes the web uses (events, journal, records, event-types, start-flow, prepared-activation, audit); it is an exhaustive switch, so adding an allowlisted ID without a handler fails typecheck. `auditOwnership` says whether the canonical handler or the gateway appended the audit fact.
- `lib/agents/runtime.ts` wires default instances (`getDefaultAgentRestGateway`, etc.).

### Grant allowlist

`AGENT_KEY_GRANTABLE_CAPABILITY_IDS` (`contracts/src/agent-key-grants.ts`) is the only grant vocabulary and must be a subset of the catalog's agent-invocable set (persisted `agent_api_key_grants` enum); contracts assert at load. Enforced in: issuance schema, admin form, key persistence (`drizzle-key-repository.ts`), authentication (out-of-allowlist stored grants are dropped), gateway (`CAPABILITY_NOT_GRANTED`), dispatcher, OpenAPI. Deliberately absent: `publish-event-type-version`, journal writes, joining/reactivating/reopening events, configuration writes. `grant-groups.ts` presents grants in three risk groups: `reads-and-reports`, `drafts`, `synthetic-event-lifecycle` (start/all-clear/close accepted from an agent only against the synthetic roster).

### Drafts, human publish

An agent may create/update an unpublished event-type template draft; only a human administrator publishes (Responses admin page `app/(admin)/event-types/manage`). The engine permits publication only to the actor who last saved the draft ("Only the actor who last saved this draft can publish it"), so "Approve and publish" re-saves the reviewed wording under the reviewer then publishes; `discard-event-type-draft` closes a draft (updates then return 409). `list-event-type-drafts` and `discard-event-type-draft` are human-only on web/mobile. See `lib/capabilities/event-types.ts` and tests `event-types.test.ts` / `event-types.integration.test.ts` under `lib/agents`.

### Keys and limits

- Issue/revoke/list: `issue-agent-api-key`, `revoke-agent-api-key`, `list-agent-api-keys` (admin page `app/(admin)/agents`, `lib/agents/admin-capabilities.ts`). `IssueAgentApiKeyInputSchema` requires a bounded `expiresInSeconds` (max 366 days); the form handler refuses an empty expiry. The plaintext credential is returned once; metadata never includes the verifier digest. Rotation: `docs/runbooks/rotation-api-keys.md`.
- `lib/agents/rate-limit.ts`: 60 requests/key/minute (charged at authorization, before the protected-action check) and 20/key/hour across `export-drill-records`, `export-event-summary`, `create-activation-preview` (charged at dispatch, so a refused request never reaches the capability). Exceeded → `429 RATE_LIMITED` + `Retry-After`; only the first refusal per lockout is audited (`access-denial`, reason `RATE_LIMITED`; protected aliases audit as `human-only-rejection`). In-memory per process: with up to four App Runner instances the effective ceiling is up to 4×. Changing a constant means updating `docs/ARCHITECTURE.md`, `packages/mcp/README.md` and the rate-limit tests together.
- Agent surface readiness is `configured-unverified` in `docs/INTEGRATIONS.md`.

## MCP server (`packages/mcp`)

- Transports: `src/stdio.ts` (newline-delimited JSON-RPC; stdout carries only protocol messages) and `src/http.ts` (loopback-only `/mcp`, stateless Streamable HTTP, JSON responses, origin allowlist via `PSD_EOC_MCP_ALLOWED_ORIGINS`; a non-loopback `PSD_EOC_MCP_HTTP_HOST` is a configuration error). `src/protocol.ts` implements MCP (`2026-07-28` plus older initialization-based versions); `src/agent-client.ts` calls REST with `PSD_EOC_AGENT_API_KEY` / `PSD_EOC_AGENT_API_BASE_URL` (remote must be HTTPS; redirects rejected).
- `src/manifest.ts` defines `MCP_TOOLS`: direct tools for allowlisted IDs (events, journal search, drill records, exports, stale roster report, facilities/threats/event types, activation preview and `prepare-activation`) plus the facade `draft-message-template-revision`, which composes four scoped grants (`get-event-type-version`, `get-event-type-draft`, `create-event-type-draft`, `update-event-type-draft`). A schema guard rejects any human-only action ID. `src/resources.ts` serves `psd-eoc://docs/architecture` and `psd-eoc://docs/readiness` (from `docs/`).
- The server instructions tell clients that starting a real incident, sending a real notification, declaring an all-clear, and closing a real event always require an authenticated human in the PSD EOC app.
- Untrusted text: results for tools in `MCP_UNTRUSTED_CONTENT_TOOL_NAMES` get a fixed data-notice prefix on text content (not on `structuredContent`). Mutation calls send a content-derived `Idempotency-Key`: a digest of the capability and canonical input, so a retried tool call replays rather than duplicating a draft. The digest is unsalted and stored as the server-side idempotency key, and idempotency records do not expire; this is acceptable only because the adapter's current mutations carry no student or recipient data. Salt the digest per agent key, or leave such fields out, before exposing a mutation that carries them. `429` surfaces as a retryable tool error; the server never retries itself.

## Change recipes

**Make a capability agent-grantable / add an MCP tool**: (1) contracts: catalog entry's invocation policy, add to `AGENT_KEY_GRANTABLE_CAPABILITY_IDS` and the DB grant enum migration if new (`agentGrantOrderAfter`); (2) `lib/agents/dispatcher.ts` case + `openapi.ts`; (3) `grant-groups.ts` group; (4) `packages/mcp/src/manifest.ts` tool (+ untrusted list if it carries free text); (5) update `packages/mcp/README.md` and `docs/ARCHITECTURE.md`; (6) tests above plus `human-only-agent-surface.test.ts`. Verify as a consumer: `bun test packages/mcp` and the OpenAPI test. Escalate if the capability can mutate a real event — that is the product owner's decision.

**Checks**: `bun test packages/server/lib/agents packages/mcp packages/contracts/src/agent-key-grants.test.ts`; `bun run --cwd packages/mcp typecheck`. Server DB-backed (`*.integration.test.ts`) need the synthetic DB ([verification](../testing/verification-and-testing.md)).
