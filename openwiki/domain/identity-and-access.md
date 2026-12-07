---
type: Domain Concept
title: Identity, sessions, roles, and facility scope
description: How staff sign in with Google OIDC on web and mobile, how Google Groups membership and direct admissions decide roles and facility scope, session, membership-grace and CSRF handling, and how the capability engine enforces principal, source, and facility scope server-side.
tags: [auth, oidc, sessions, roles, facility-scope, google-groups]
openwiki:
  roles: [domain, architecture]
  change_kinds: [security, lifecycle]
  source_paths:
    - packages/server/lib/auth/oidc.ts
    - packages/server/lib/auth/sessions.ts
    - packages/server/lib/auth/session-cookie.ts
    - packages/server/lib/auth/middleware.ts
    - packages/server/lib/auth/trusted-group-access.ts
    - packages/server/lib/auth/live-membership.ts
    - packages/server/lib/auth/access-membership-sync.ts
    - packages/server/lib/auth/campus-scope.ts
    - packages/server/db/schema/identity.ts
  symbols: [facilityScopeFromGroups, MEMBERSHIP_FRESHNESS_MS, WEB_SESSION_COOKIE_NAME, WEB_CSRF_COOKIE_NAME, executeRepositoryAuditedOidcCompletion, resolveHumanCapabilityInvocation, campusMateFacilityIds]
  test_paths:
    - packages/server/lib/auth/oidc.test.ts
    - packages/server/lib/auth/sessions.test.ts
    - packages/server/lib/auth/trusted-group-access.test.ts
    - packages/server/lib/auth/sign-in-authorization.database.test.ts
    - packages/server/lib/auth/access-membership-sync.test.ts
  invariants:
    - Only an authenticated human acting in the app can perform the four human-only actions.
    - Group membership is re-read on every authorization and a stale membership fails closed.
    - A person acts at the union of all their groups; precedence is pinned by tests.
  validation_commands: [bun test packages/server/lib/auth/trusted-group-access.test.ts packages/server/lib/auth/sessions.test.ts]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:07:26.159Z
sources:
  - id: openwiki-source-f6d8d2317352d47afc2de551
    resource: repo://infra/src/stack/psd-eoc-stack.ts
  - id: openwiki-source-f3797d6b13bab046eabc34da
    resource: repo://packages/contracts/src/capability-catalog.ts
  - id: openwiki-source-5cc19039a2a3fd12c19a62a0
    resource: repo://packages/contracts/src/human-only.ts
  - id: openwiki-source-2e2e61ff686b57a758665bb3
    resource: repo://packages/contracts/src/identity.ts
  - id: openwiki-source-c26af3dc828a0fa170a053fc
    resource: repo://packages/contracts/src/shared.ts
  - id: openwiki-source-10f8e1d90925536c20469e86
    resource: repo://packages/server/lib/auth/app-review-sign-in.ts
  - id: openwiki-source-8cf35f2776c7d47bd3f7e44c
    resource: repo://packages/server/lib/auth/campus-scope.ts
  - id: openwiki-source-85bf96b2f1df2671f32f8eda
    resource: repo://packages/server/lib/auth/identity-providers.ts
  - id: openwiki-source-e4d269fac2481577a5403cbd
    resource: repo://packages/server/lib/auth/live-membership.ts
  - id: openwiki-source-2836383084d17aecf5f19c84
    resource: repo://packages/server/lib/auth/middleware.ts
  - id: openwiki-source-c23bea74d3f7362c67a71925
    resource: repo://packages/server/lib/auth/oidc.ts
  - id: openwiki-source-00a94be5152cbb2d817230a6
    resource: repo://packages/server/lib/auth/partner-sign-in-authorization.ts
  - id: openwiki-source-cc67a59d55a40e8e2039502e
    resource: repo://packages/server/lib/auth/partner-sign-in.ts
  - id: openwiki-source-421fa399cabd6d33d5b99137
    resource: repo://packages/server/lib/auth/sessions.ts
  - id: openwiki-source-354ff7d3b5412707e2a1f56a
    resource: repo://packages/server/lib/auth/sign-in-authorization.ts
  - id: openwiki-source-4d3071d2112f2889ee0b6a35
    resource: repo://packages/server/lib/auth/trusted-group-access.ts
  - id: openwiki-source-7486925151908ed037e4fa8e
    resource: repo://packages/server/lib/capabilities/admin.ts
  - id: openwiki-source-e9ba3ba5d386919c0f0cf2bc
    resource: repo://packages/server/lib/capabilities/engine.ts
  - id: openwiki-source-577d0b0d3900929871192147
    resource: repo://packages/server/lib/config/deployment.ts
  - id: openwiki-source-07567532871c3ceaa634e0ac
    resource: repo://packages/server/lib/config/staff-email.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:07:26.159Z" }
---

# Identity, sessions, roles, and facility scope

**Consult this page** for sign-in, session lifetime/refresh/revocation, membership grace, role or facility-scope rules, admissions, the Groups-based access sync, or app-review sign-in.

## Principals and what the engine enforces

`ActorSchema` kinds: `human`, `agent`, `system`. `InvocationSourceSchema`: `web`, `mobile`, `agent-rest`, `mcp`, `worker`, `scheduled-job`, `webhook`. `isActorSourceCompatible` pins which combinations are legal ([capability engine](../architecture/capability-engine.md)). Agents authenticate with API keys instead ([agent API and MCP](../integrations/agent-api-and-mcp.md)).

Roles are `staff`, `admin`, and `partner` (`RoleSchema` in `packages/contracts/src/shared.ts`). `partner` must be held alone (`isExclusiveRoleSet`) and is never a staff role, so no group can grant it. Everything else is facility scope (`FacilityScope`: `{kind:'district'}` or `{kind:'facilities', facilityIds}`).

The capability engine is deny by default for each invocation:

- `assertInvocationAllowed` refuses any invocation whose principal kind or source is not in the capability's written policy. A partner session may run only the partner allowlist, and the refusal does not reveal which role was missing.
- `authorizeExecution` checks facility scope through `scopeAllowsFacility`: a facility outside the caller's scope is refused with `CAPABILITY_SCOPE_DENIED`. Campus mates are admitted only for capabilities that declare `campusParticipation`, which are the ones that open an event and take part in its timeline. All other capabilities keep the strict facility scope.
- The four human-only actions (`HUMAN_ONLY_ACTION_IDS` in `packages/contracts/src/human-only.ts`) additionally require a human actor and a current human confirmation. Anything else is refused with `HUMAN_ONLY_REQUIRED` or `CONFIRMATION_REQUIRED`.
- The engine has no generic role check. Role requirements are enforced by the capability's handler or adapter, for example `requireRole` in `lib/auth/middleware.ts` and `requireAdministrator` in the admin capability, which requires a web source, the `admin` role, and district scope.

`resolveHumanCapabilityInvocation` converts an authenticated session into trusted invocation facts, so mutations carry the session's own actor, scope, and device epoch rather than anything from the request body. Web and mobile mutations use this same engine; there is no side-door path.

## Sign-in

- **Web staff sign-in**: `app/(auth)/auth/sign-in` redirects to Google (OIDC, verified with `jose` in `lib/auth/oidc.ts`), and Google returns to `app/(auth)/auth/callback`. The callback accepts only an `RS256` ID token whose issuer is trusted for staff (`isTrustedStaffIssuer`), whose audience is the configured client, whose email is verified, and whose nonce matches the transient state.
- **Hosted domain is configuration, not a sign-in gate**. `GOOGLE_OIDC_HOSTED_DOMAIN` names the district's staff domain. `staffHostedDomain` (`lib/config/deployment.ts`) reads it, and it bounds staff address validation (`lib/config/staff-email.ts`) and the partner refusal of district addresses. The callback records Google's `hd` claim on the verified principal but does not compare it to the configured domain. Who gets in is decided by group membership and admissions, not by the `hd` claim.
- **Cookies**: the web session cookie is `__Host-psd-eoc-session` and the CSRF cookie is `__Host-psd-eoc-csrf` (`WEB_SESSION_COOKIE_NAME` and `WEB_CSRF_COOKIE_NAME`). Both use `SameSite=Strict` (`lib/auth/middleware.ts`). Mutating web calls must pass CSRF verification, and mobile mutations use a bearer token instead.
- **Mobile**: `app/api/auth/mobile/oidc/start` and `app/api/auth/mobile/oidc/exchange` implement a start-then-exchange authorization-code flow with PKCE-style state (flow token and state schemas in `oidc.ts`) for the native app ([mobile app](../integrations/mobile-app.md)). `app/api/auth/refresh` rotates refresh tokens and `app/api/auth/revoke` revokes sessions.
- **App-store review account**: `app/api/auth/mobile/app-review` with `lib/auth/app-review-sign-in.ts` replaces only the identity check with a review code. Everything after it is the Google path: the account must still be admitted, keeps its facility limit, and receives a session from the same capability. A deployment with no code digest has no review sign-in (runbook `docs/runbooks/app-store-review.md`).
- **Partner first responders are a separate identity kind, not a staff sign-in path.** They sign in with an emailed one-time code, or with a passkey once enrolled, against their own Cognito user pool, on the web or in the native app ([partner web sign-in](partner-sign-in.md)), admitted only by an administrator's admission ([partner access](partner-access.md)). The pool itself is defined in [infrastructure](../operations/infrastructure.md#partner-first-responder-directory-terraform-stateful-root). `lib/auth/identity-providers.ts` is the only registry of trusted issuers: Google maps to staff and one configured Cognito pool maps to partner, and each verifier accepts only its own kind. The staff admission rules below do not apply to partners, and `authorizePartnerSignIn` refuses any district address as a partner.
- **Sign-in completion is the one pre-session capability.** `complete-oidc-sign-in` runs through `executeRepositoryAuditedOidcCompletion`, whose serializable repository commits replay protection, session issuance, and the access-gate audit together. Staff Google sign-in and partner sign-in both complete through it, and the call-site allowlist is pinned in `capabilities/execution-boundary.test.ts`.

```mermaid
flowchart TD
  A["Google signs the person in"] --> B["Verify ID token: issuer, audience, nonce, email verified"]
  B --> C["Live reconcile of group membership with Google"]
  C --> D["decideAccess: admission or fresh group membership"]
  D -- "no grant" --> E["Refused with bounded reason"]
  D -- "granted" --> F["Create or update user, derive roles, rewrite facility scope"]
  F --> G["complete-oidc-sign-in issues session and audit atomically"]
```

Staff sign-in path from callback to session. Refusals carry only a bounded reason, and a disabled account is refused even while its groups would grant access.

## Who may sign in: groups and admissions

Group identifiers are not source literals: each trusted group is a stored `group_sources` row that an administrator configures, and `decideAccess` reads the active rows at sign-in. Access is derived from Google Groups membership captured by the scheduled access-membership sync (`sync-access-membership` capability; `access-membership-sync.ts`, `google-access-membership.ts`, ops script `packages/server/scripts/operations/sync-access-membership.ts`). The ECS scheduled task `AccessSyncSchedule` in `infra/src/stack/psd-eoc-stack.ts` runs `cron(0 */2 * * ? *)`, every two hours. Group sources (`group_sources`) have a **purpose**: `access` (grants district-wide access), `building` (a facility's staff roster, granting `staff` at that school), or `others`. `grantedRole` is `staff` or `admin`.

`decideAccess` (`lib/auth/trusted-group-access.ts`) grants a sign-in on any one of three bases:

- **Admission**: a non-revoked `admitted_accounts` row for the address. It is read from the database and needs no freshness bound, and it grants `staff` only. Admins create and revoke admissions (`admit-account`, `revoke-admitted-account`), and admissions are how the first administrator gets in (`docs/guides/first-administrator.md`, `db/bootstrap-access.ts`).
- **Access group**: an active `access` group containing the person, which grants the group's `grantedRole`.
- **School staff group**: an active `building` group that is connected to Google and has a facility, which grants `staff` at that school.

Only the groups a person is actually in must be fresh. Each group's evidence is the newer of the sync's group-level capture and the person's own row capture, and a group whose evidence is older than `MEMBERSHIP_FRESHNESS_MS` (24 h) is ignored. If every held group is stale and no admission applies, the refusal is `MEMBERSHIP_STALE`. Refusals are the bounded codes `NO_TRUSTED_GROUPS_CONFIGURED`, `NOT_IN_A_TRUSTED_GROUP`, and `MEMBERSHIP_STALE`.

- `facilityScopeFromGroups(groups, admitted)` unions every usable group on every request. Any `access` group gives district scope. Otherwise the scope is the set of `building` group facilities. A direct admission with no sign-in group returns `null`, which means the stored limit decides. A school group beside an admission does not narrow it.
- `authorizeSignIn` (`lib/auth/sign-in-authorization.ts`) runs the live reconciliation first, then `decideAccess`. It refuses a disabled account with `ACCOUNT_DISABLED`, creates the user on a first sign-in, and rewrites the stored facility scope when groups grant one. Roles are not stored: they are derived from the groups at every sign-in, so removing someone from an administrator group removes the role on their next sign-in. Role changes are recorded in `user_role_changes`.
- **Live reconciliation**: `live-membership.ts` asks Google about one person's membership in every active sign-in group and school staff group, then writes confirmed memberships with the current instant and removes denied ones. A Google failure or database failure changes nothing and falls back to the stored membership. Removing the last reachable administrator is refused, using the same `ADMIN_AVAILABILITY_LOCK_SQL` lock as role-state changes.

## Sessions and membership freshness

Session policy is read by `readSessionPolicy` in `lib/auth/sessions.ts` from explicit, bounded environment variables. Invalid values fail closed with `SessionConfigurationError`.

| Setting | Variable | Default | Bounds |
|---|---|---|---|
| Session lifetime | `PSD_EOC_SESSION_LIFETIME_SECONDS` | 90 days | 1 to 365 days |
| Membership TTL | `PSD_EOC_MEMBERSHIP_TTL_SECONDS` | 24 hours | 5 minutes to 7 days |
| Membership outage grace | `PSD_EOC_MEMBERSHIP_GRACE_SECONDS` | 3 days (the callback route passes 72 hours) | 60 seconds to 14 days |

- **Session tokens** are opaque 256-bit bearers. Only their SHA-256 digests are persisted. Refresh rotates the token, and replaying a retired token revokes its session with `REFRESH_TOKEN_REPLAY` and unregisters its push tokens (`session_token_issuances`, `rotations`, `replays`, `session_revocations`).
- **Each request re-checks the session.** `authorizeStoredSession` refuses a disabled user, a revoked device enrollment, a source that does not match the device platform, a revoked session, an inactive connectivity epoch, and an expired session. Revocations are read from the database on every request, so they take effect on the next request. The exported `MAX_REVOCATION_STALENESS_SECONDS` (60) is the documented bound for that check and is not referenced elsewhere.
- **Membership state** is evaluated per request, not just at sign-in. A session is `fresh` until the membership TTL passes, then `grace` until the grace window ends. After that, the request fails with `MEMBERSHIP_GRACE_EXPIRED` and the person needs fresh Google-backed evidence. A Google outage therefore cannot end existing sessions immediately, but it cannot extend access indefinitely either.

```mermaid
stateDiagram-v2
  [*] --> Fresh: membership captured
  Fresh --> Grace: membership TTL passes
  Grace --> Expired: grace window passes
  Expired --> [*]: new sign-in required
```

Membership lifecycle for one session. Revocation and device changes end a session at any state, and are not part of this timeline.

- **Effective scope** is the intersection of the stored user scope and the membership scope. A district side yields the other side, and two facility lists keep only their shared schools. An empty intersection fails with `FORBIDDEN`. The result also carries `campusFacilityIds` for campus mates when the stored scope is limited.
- **Campus rule**: an event reaches every school on its campus (neighborhood versions), so `campusMateFacilityIds` extends a facility-limited person's visibility to campus-mates, never to isolated facilities. This is the same rule as audience resolution in [roster and audience](roster-and-audience.md), and the engine only applies it to capabilities that declare `campusParticipation`.
- **Partner sessions** are a separate kind that this lifetime does not govern: at most one day and never past the admission behind them ([partner web sign-in](partner-sign-in.md#one-day-sessions)). Their scope is the stored limit less every isolated facility.
- A Google outage must not invalidate existing sessions or become a live dependency of activation (`docs/runbooks/roster-sync.md`). Among the sign-in paths, only the live reconciliation contacts Google, and it falls back to stored evidence; the scheduled sync is the separate bulk refresh.

## Change guidance

- Scope precedence changes: update `trusted-group-access.test.ts` (pinned precedence including admissions) and `sign-in-authorization.database.test.ts`.
- Session, membership-grace, or token changes: `sessions.test.ts`, `session-cookie.test.ts`, `sign-in-session-round-trip.database.test.ts`. Touching OIDC means checking the allowlisted routes in `execution-boundary.test.ts`.
- Never add client-side-only gating. Authorization happens in the server capability engine and in each handler's role and facility checks. Role and scope changes are audited facts (`user_role_changes`).
- Credential rotation: `docs/runbooks/rotation-google-oauth.md`. Database tests need the synthetic DB ([verification](../testing/verification-and-testing.md)).
