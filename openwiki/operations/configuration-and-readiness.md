---
type: Operations Guide
title: Tenant configuration, readiness register, and runbooks
description: Where district-specific configuration lives (CDK context manifest, git-ignored cdk.local.json, runtime environment variables, mobile identifiers), how provider activation is gated, where current deployment and provider readiness is recorded, how the runbook set is organized, and which documentation checks enforce these rules.
tags: [configuration, tenant, readiness, runbooks, open-source]
openwiki:
  roles: [operations, delivery]
  change_kinds: [configuration, documentation-contract]
  source_paths:
    - docs/CONFIGURATION.md
    - docs/INTEGRATIONS.md
    - docs/runbooks/README.md
    - infra/cdk.json
    - infra/cdk.local.example.json
    - infra/src/tenant-context.ts
    - infra/src/stack/psd-eoc-stack.ts
    - infra/terraform/stateful/outputs.tf
    - packages/server/lib/config/deployment.ts
    - packages/server/lib/config/app-association.ts
    - packages/server/lib/config/store-listings.ts
    - packages/server/app/.well-known/apple-app-site-association/route.ts
    - packages/server/app/.well-known/assetlinks.json/route.ts
    - packages/server/app/nav/store-links-footer.tsx
    - packages/mobile/app.config.ts
    - infra/src/stack/config.ts
    - scripts/verify-documentation.ts
    - scripts/verify-example-config.ts
  symbols: [readTenantContext, applicationOrigin, organizationName, staffHostedDomain, iosBundleId, displayTimeZone, readDeploymentIdentity, appleAppTeamId, appleAppStoreId, androidApplicationId, androidSigningFingerprints, appleAppSiteAssociation, androidAssetLinks, mobileStoreListings, StoreLinksFooter]
  test_paths:
    - infra/test/tenant-context.test.ts
    - infra/test/stack/psd-eoc-stack.test.ts
    - packages/server/lib/config/deployment.test.ts
    - packages/server/lib/config/app-association.test.ts
    - packages/server/lib/config/store-listings.test.ts
    - packages/server/app/nav/store-links-footer.test.tsx
    - packages/mobile/scripts/distribution-config.test.ts
    - scripts/verify-documentation.test.ts
    - scripts/verify-example-config.test.ts
  invariants:
    - No district name, domain, account ID, region, bundle ID or hostname is a literal in source; all are configuration.
    - Current deployment and provider state is written only in docs/INTEGRATIONS.md.
    - An unconfigured store identity serves no association document; a malformed one is a configuration error, never a document a platform silently refuses.
    - A store link is shown only for a store whose identifier is configured; with neither configured the web footer renders nothing.
  validation_commands:
    - bun run verify:config
    - bun run verify:docs
    - bun test packages/server/lib/config/app-association.test.ts packages/server/lib/config/deployment.test.ts packages/server/lib/config/store-listings.test.ts
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T08:08:26.722Z
sources:
  - id: openwiki-source-5f5b95b3d6a215fa02ceb945
    resource: repo://.env.example
  - id: openwiki-source-e63bde7e93caef957f70314b
    resource: repo://.github/workflows/psd-ci.yml
  - id: openwiki-source-ea70eb6c045047448e446296
    resource: repo://.gitignore
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-14419246c775fb65c85c445e
    resource: repo://docs/CONFIGURATION.md
  - id: openwiki-source-a44d362c55971b591e98557a
    resource: repo://docs/INTEGRATIONS.md
  - id: openwiki-source-94e68baf45382fda775ad4b3
    resource: repo://docs/runbooks/README.md
  - id: openwiki-source-0ca61801de05da878bfc227f
    resource: repo://infra/bin/psd-eoc.ts
  - id: openwiki-source-143b76de393ceb87a36a7e36
    resource: repo://infra/cdk.json
  - id: openwiki-source-4cef5ff8258cfbb69fb2a881
    resource: repo://infra/cdk.local.example.json
  - id: openwiki-source-b70bf2ca192711f84dfefd33
    resource: repo://infra/src/stack/config.ts
  - id: openwiki-source-f6d8d2317352d47afc2de551
    resource: repo://infra/src/stack/psd-eoc-stack.ts
  - id: openwiki-source-35952d1eb165f1260f6c86bd
    resource: repo://infra/src/tenant-context.ts
  - id: openwiki-source-6969f4867206a98f853593a6
    resource: repo://infra/terraform/stateful/variables.tf
  - id: openwiki-source-8d0e1a363ac60bb26039d0ee
    resource: repo://packages/mobile/app.config.ts
  - id: openwiki-source-1dd437e90e8a86a3e71c1a0a
    resource: repo://packages/server/app/.well-known/apple-app-site-association/route.ts
  - id: openwiki-source-6dd7ede337fc6494e654d298
    resource: repo://packages/server/app/nav/store-links-footer.tsx
  - id: openwiki-source-dfcf6b1831f260f270654c26
    resource: repo://packages/server/lib/auth/partner-passkey.test.ts
  - id: openwiki-source-801cda658221cbf69ae680e7
    resource: repo://packages/server/lib/auth/partner-passkey.ts
  - id: openwiki-source-4f2741d1cc00bd28082b6f5d
    resource: repo://packages/server/lib/config/app-association.ts
  - id: openwiki-source-577d0b0d3900929871192147
    resource: repo://packages/server/lib/config/deployment.ts
  - id: openwiki-source-1a20d5b71c8604c190840973
    resource: repo://packages/server/lib/config/store-listings.ts
  - id: openwiki-source-dd28c1ee1111927ada77e021
    resource: repo://scripts/verify-documentation.ts
  - id: openwiki-source-523144574c35208e6ced1eec
    resource: repo://scripts/verify-example-config.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-28T08:06:27.130Z" }
---

# Tenant configuration, readiness register, and runbooks

PSD EOC is open source and built so any district can clone it, supply its own configuration, and run it on its own AWS account and Google Workspace ([architecture overview](../architecture/overview.md)). That rule shapes everything in this page. Under the tenant-configuration rule in `AGENTS.md`, district names, domains, email addresses, Google Group addresses, AWS account IDs, regions, bundle identifiers, store IDs, OAuth client IDs and stack names are **configuration** (environment variables, deployment parameters or database rows), never literals in source.

Two documents hold the operating contract. `docs/CONFIGURATION.md` says what a district must configure. `docs/INTEGRATIONS.md` is the only current source for deployed-stack, DNS, OIDC, alarm, provider, mobile and partner readiness; the runbook index and each runbook defer to it. This wiki does not restate readiness statuses either, so read the register for the current state. This page maps those documents, the configuration layers behind them, and the checks that keep them honest.

**Consult this page when** adding a configuration key, wiring a new environment variable, touching tenant-specific values, changing provider activation gates, or deciding where an "is it live?" statement belongs.

## Configuration layers

| Layer | Where | Notes |
| --- | --- | --- |
| Shared CDK context | `infra/cdk.json` | Committed. Feature flags, the threat list, and synthetic test groups only. |
| Tenant manifest | git-ignored `infra/cdk.local.json`, shape in `infra/cdk.local.example.json` | Every `psdEoc:*` key except `psdEoc:syntheticGroups` and `psdEoc:threats` (organization name, hosted domain, application origin, facilities, neighborhoods, SES sender, SMS support contact, GCP project values, iOS bundle ID, optional Apple team ID, App Store ID and Android application ID and signing fingerprints behind the [association documents](#mobile-app-association-documents), monitoring runbook base URL, etc.). Read by `infra/src/tenant-context.ts` (`readTenantContext`). The AWS account ID, SMS support phone and Google Cloud billing account are supplied only through this git-ignored file; the committed example uses placeholder values. |
<!-- openwiki: broken internal link [infrastructure.md#terraform-migration-plan-phase-1-built-not-applied] heading anchor "terraform-migration-plan-phase-1-built-not-applied" does not exist in "infrastructure.md". Fix the href or restore the target, then delete this comment. -->
| CloudFormation parameters | passed to `cdk deploy --parameters` | Enable flags such as `EnableExpoPushWorker`, direct-push enablement, protected secrets paths; indexed in `docs/CONFIGURATION.md`. The three `PartnerUserPool*` parameters default to `UNCONFIGURED` and take their values from `terraform output stack_parameters` of the stateful root, whose tfvars inputs `ses_identity_domain`, `ses_region` (the region that holds that identity, which may differ from the pool's) and `partner_email_from_address` set the SES sender for partner email (see [partner email delivery](infrastructure.md#email-delivery-developer-ses-identity)); they are all-or-nothing and gated as described in [partner first-responder directory](infrastructure.md#partner-first-responder-directory-terraform-stateful-root). The proposed migration would turn these into typed Terraform variables with no defaults, fed from git-ignored tfvars and a GitHub `production` environment. Its phase 1 (the bootstrap root and the Terraform workflow) is built and has run against production per the readiness register; see [Terraform migration plan](infrastructure.md#terraform-migration-plan-phase-1-built-not-applied) and [Terraform state bootstrap and CI](terraform-ci-pipeline.md). |
| Server runtime environment | env vars read in `packages/server/lib/config/deployment.ts` | `GOOGLE_OIDC_APPLICATION_ORIGIN`, `GOOGLE_OIDC_HOSTED_DOMAIN`, `PSD_EOC_DISPLAY_TIME_ZONE`, `PSD_EOC_IOS_BUNDLE_ID`, `PSD_EOC_ORGANIZATION_NAME`, privacy/SMS contact values, `DATABASE_*`, and the optional `PSD_EOC_APPLE_APP_TEAM_ID`, `PSD_EOC_ANDROID_APPLICATION_ID` and `PSD_EOC_ANDROID_SIGNING_FINGERPRINTS` read by `appleAppTeamId`, `androidApplicationId` and `androidSigningFingerprints` for the [association documents](#mobile-app-association-documents), plus the optional `PSD_EOC_APPLE_APP_STORE_ID` read by `appleAppStoreId` for the [web footer's store links](#store-links-in-the-web-footer). Readers accept an injected environment so tests can assert fail-closed behavior. Partner account mail reads `PSD_EOC_SES_FROM_ADDRESS` and `PSD_EOC_SES_CONFIGURATION_SET_NAME` in `packages/server/lib/partners/providers.ts`; the stack sets the set name to its partner set, and partner access stays off when either is missing ([partner mail](../domain/partner-access.md#partner-mail)). Partner web sign-in reads `PSD_EOC_PARTNER_USER_POOL_ID`, `PSD_EOC_PARTNER_USER_POOL_CLIENT_ID`, and `PSD_EOC_PARTNER_USER_POOL_CLIENT_SECRET_ARN` in `packages/server/lib/auth/identity-providers.ts`; with the pool id absent or `UNCONFIGURED` the sign-in page says the deployment has not enabled partner accounts ([partner web sign-in](../domain/partner-sign-in.md#configuration-and-readiness)). |
| Mobile build config | `packages/mobile/app.json`, `eas.json`, `EXPO_PUBLIC_*` | Replaced per district fork; the bundle ID is documented to match `psdEoc:iosBundleId`. `app.config.ts` derives the passkey associated domain and Android asset statement from `EXPO_PUBLIC_PSD_EOC_API_BASE_URL` (only for an HTTPS origin with a dotted host), so no separate hostname is configured for the app. See [mobile app](../integrations/mobile-app.md). |
| Database rows | facilities, group sources, event types, channel configuration | Seeded by the deployment bootstrap ([infrastructure](infrastructure.md)); see [data model](../domain/data-model.md). |

### The local tenant manifest

`infra/cdk.local.json` is the only place a district's identity lives on disk. The AWS account ID, the SMS support phone and the Google Cloud billing account live only there, never in a committed file, and the rest of the tenant-configuration rule in `AGENTS.md` applies to every other identity value. Git ignores it (`.gitignore` lists `infra/cdk.local.json` and the CDK context cache `infra/cdk.context.json`, whose keys embed the account). `infra/src/tenant-context.ts` enforces its split with `cdk.json`:

- `readTenantContext` merges the `psdEoc:*` keys of `cdk.json` with the local file. A key defined in both files is an error, not a precedence question, so the deployed stack and the operator scripts cannot disagree.
- The local file may contain only `psdEoc:*` keys; any other key is refused.
- Synthesis and deployment fail without the file, because `readDeploymentTarget` and `readDeploymentIdentity` in `infra/src/stack/config.ts` require its keys. `readDeploymentTarget` validates the account, region, sender, database VPC range and runbook base URL; `readDeploymentIdentity` validates the identity keys. Both fail the synth when a required key is missing or invalid. `readDeploymentIdentity` also fails the synth on a present but malformed optional store, Apple team or Android signing value, rather than skipping it.
- AWS operator tooling falls back to a reserved, all-zero placeholder account when the file is absent. That placeholder matches no live credential, so the tooling refuses every AWS mutation until the file exists. The GCP tooling refuses to start without its keys.

CI never has the local file. The stack tests read `cdk.local.example.json`, and CI runs `synth:example` on the second-district fixture. Start from `infra/cdk.local.example.json`: it lists every key with a synthetic tenant (`.invalid` domains and hostnames, placeholder account, billing and phone values), and a district replaces every value before its first synthesis.

### The three deliberate literals

Source is free of district identity except for three deliberate categories, which the tenant rule names and which this repository does not extend:

- the mobile bundle identifier and keychain service names (renaming them signs out every installed device);
- applied migrations, which are preserved byte-for-byte; and
- leak-detector assertions (`git grep psd401 -- '*.ts' '*.tsx'` lists them).

Do not add to that number. Test fixtures use invented districts, schools and people, and the committed example configuration uses reserved `.invalid` names.

## Documentation contracts (why docs edits can fail the gate)

`scripts/verify-documentation.ts` (`bun run verify:docs`) runs in CI as part of the lint command (`.github/workflows/psd-ci.yml`). It scans every Markdown file in the repository except the generated `openwiki/` tree, which `currentMarkdownFiles` skips because this wiki restates the sources rather than being one (pinned by the test "ignores the generated OpenWiki knowledge base" in `scripts/verify-documentation.test.ts`). Its checks include:

- relative links and anchors resolve, and documented `bun run <script>` and `bun <file>.ts` commands exist;
- no hard-coded protected tenant identity: a 12-digit run other than the reserved placeholder account, or specific production hostnames and regions, is refused;
- a fixed set of volatile readiness phrasings appears only in `docs/INTEGRATIONS.md`, and the retention-schedule identifiers appear only there too;
- exactly one readiness-register marker exists, and every current runbook links `../INTEGRATIONS.md` and carries no dated readiness declaration, while the runbook index defers to the register;
- the CDK-context list in `docs/CONFIGURATION.md`, between `docs-contract` markers, matches the `psdEoc:*` keys of `infra/cdk.json` plus `infra/cdk.local.example.json`;
- each monitoring runbook anchor used by `infra/src/monitoring.ts` has a current procedure link in `infra/README.md`;
- records-retention policy lines (`automated-disposition: prohibited`, etc.) are bounded, and no text authorises deletion, purge or lifecycle rules (see [data model](../domain/data-model.md#database-schema-migrations-and-append-only-rules)).

Among the marked lists, only the CDK-context list is compared with the `psdEoc:*` keys of the two JSON files. The two records-retention lists are compared with constants in the same script, and no check here compares the template-parameter list in `docs/CONFIGURATION.md` with the synthesized stack.

When adding a key to the manifest or env, update the marked list in `docs/CONFIGURATION.md` in the same change. `bun run verify:config` (`scripts/verify-example-config.ts`) parses `.env.example` as one unique `KEY=value` set and checks that it describes a valid synthetic deployment: a reserved `.invalid` origin, staff domain and bundle identifier, a valid time zone and organization name, and a `DATABASE_URL` that names the same synthetic PostgreSQL database as `TEST_DATABASE_URL`.

## Partner passkey relying party

A partner passkey is bound to one hostname, its relying-party id, and that hostname is configured in two places that must agree:

- **Server:** derived from `psdEoc:applicationOrigin` (runtime `GOOGLE_OIDC_APPLICATION_ORIGIN`) by `partnerRelyingPartyIdFromOrigin` in `packages/server/lib/auth/partner-passkey.ts`. An origin with a path is refused when it is read, and a hostname that cannot be a relying-party id, such as an address literal, is refused rather than used. A port is not part of the relying-party id, so `partnerRelyingPartyIdFromOrigin` drops it and the id is the bare hostname.
- **Pool:** the Terraform variable `passkey_relying_party_id` in `infra/terraform/stateful/variables.tf`, which feeds the pool's `web_authn_configuration` in `main.tf`. Its validation accepts only a public hostname.

Supply the host part of `psdEoc:applicationOrigin` (for `https://eoc.example.invalid`, `eoc.example.invalid`). A mismatch makes the server refuse every ceremony the pool offers (`requestOptionsFor`, `creationOptionsFor`), so passkey sign-in and enrollment become unavailable while the emailed code is unaffected. Changing the origin after partners have enrolled therefore invalidates their passkeys; they re-enroll on the next emailed-code sign-in, and no partner loses access. The full rule is in [docs/CONFIGURATION.md](../../docs/CONFIGURATION.md) (section "The partner passkey relying party"); the sign-in behavior is in [partner web sign-in](../domain/partner-sign-in.md#passkey-sign-in-and-enrollment-issue-599).

Narrow checks: `bun test packages/server/lib/auth/partner-passkey.test.ts` (the test `is the application origin’s own hostname` and `production uses the configured origin and development the request’s`), and `bun run verify:terraform` for the variable and the mocked `web_authn_configuration` assertion in `infra/terraform/stateful/tests/partner_user_pool.tftest.hcl`.

## Mobile app association documents

Each platform decides whether the app may ask the application origin for a passkey by fetching a document from that origin and checking it names the app. The deployment serves both documents, built in `packages/server/lib/config/app-association.ts` from three optional tenant keys (`psdEoc:appleAppTeamId`, `psdEoc:androidApplicationId`, `psdEoc:androidSigningFingerprints`):

- `/.well-known/apple-app-site-association` (`app/.well-known/apple-app-site-association/route.ts`) carries `webcredentials` for `<team id>.<iosBundleId>` and nothing else.
- `/.well-known/assetlinks.json` (`app/.well-known/assetlinks.json/route.ts`) carries one statement with `delegate_permission/common.get_login_creds` for the Android application id and up to four SHA-256 signing fingerprints. It deliberately omits `handle_all_urls`.

Behavior to preserve: with a key absent the document is a 404 and native passkeys are unavailable, while the emailed code still works; the Apple document is served whenever `psdEoc:appleAppTeamId` is set, because the bundle identifier is always required alongside it; the Android document is served only when the application id and at least one signing fingerprint are both set, so an Android application id without fingerprints serves nothing. A present but malformed value is an error on both sides: `readDeploymentIdentity` in `infra/src/stack/config.ts` fails the synth, and the server's readers in `lib/config/deployment.ts` throw `DeploymentConfigurationError`. The reason is that a malformed document is one Apple or Google silently refuses, which looks like a defect in the app. The web service receives each `PSD_EOC_*` value only when it is set (`infra/src/stack/psd-eoc-stack.ts`).

The documents are public and grant nothing. They say which app may ask for a credential; the partner admission still decides access ([partner web sign-in](../domain/partner-sign-in.md#native-passkey-sign-in-and-enrollment-issue-647)). Both are cached for an hour, but Apple and Google refresh on their own schedule. The documents are built from the same `psdEoc:applicationOrigin` as the passkey relying-party id, so the pool, the web ceremony and the documents cannot name different hostnames. The full rule is in [docs/CONFIGURATION.md](../../docs/CONFIGURATION.md#mobile-app-association-documents), and the runbook checks are in [partner access](../../docs/runbooks/partner-access.md).

Narrow checks: `bun test packages/server/lib/config/app-association.test.ts packages/server/lib/config/deployment.test.ts` (no database), `bun test infra/test/stack/psd-eoc-stack.test.ts` for the synthesized environment, and `bun run verify:docs` because the CDK-context list in `docs/CONFIGURATION.md` is contract-checked against `cdk.local.example.json`. Do not curl a live origin or run a store submission to validate; that is a human, post-deploy step.

## Store links in the web footer

The web app's operator shell and sign-in layout render a footer that points staff to the mobile app's store listings. `StoreLinksFooter` in `packages/server/app/nav/store-links-footer.tsx` is used by `app/nav/operator-shell.tsx` and `app/(auth)/layout.tsx`. Its links come from `mobileStoreListings` in `packages/server/lib/config/store-listings.ts`:

- **App Store:** `https://apps.apple.com/app/id<identifier>`, from the tenant key `psdEoc:appleAppStoreId` (environment `PSD_EOC_APPLE_APP_STORE_ID`). The identifier cannot be derived from the bundle ID, so it must be configured. `appleAppStoreId` in `packages/server/lib/config/deployment.ts` accepts only the numeric identifier (6 to 12 digits, no `id` prefix); anything else throws `DeploymentConfigurationError`.
- **Google Play:** `https://play.google.com/store/apps/details?id=<application id>`, derived from the Android application id that also feeds the [association documents](#mobile-app-association-documents).

Behavior to preserve:

- Each store is independent. A store without its identifier is omitted, and with neither configured the footer renders nothing, so a district without a store build links to nothing rather than to someone else's app.
- The listings are read at request time (`connection()` in `StoreLinksFooter`), so a build-time prerender cannot bake in empty values.
- Links open in a new tab with `rel="noopener noreferrer"`.
- The stack sets `PSD_EOC_APPLE_APP_STORE_ID` on the web service only when `readDeploymentIdentity` in `infra/src/stack/config.ts` supplies a value (`infra/src/stack/psd-eoc-stack.ts`); see [infrastructure](infrastructure.md).

Change navigation: start with `mobileStoreListings`, then the footer component. Its tests are `packages/server/lib/config/store-listings.test.ts` (which environments produce which links, and the numeric-ID refusal) and `packages/server/app/nav/store-links-footer.test.tsx` (rendering with one, both or no store). Narrow check: `bun test packages/server/lib/config/store-listings.test.ts packages/server/app/nav/store-links-footer.test.tsx`. Add `bun test infra/test/stack/psd-eoc-stack.test.ts` when the stack environment changes. Partner-facing and mobile behavior are unaffected by these links.

## Provider activation gates (dark by default)

Live notification providers are separate, fail-closed activation boundaries documented in `docs/CONFIGURATION.md`. Each has a CloudFormation parameter that defaults to dark, and the readiness register records what has been observed live:

- **Expo push**: `EnableExpoPushWorker` (default `false`) plus the protected Expo credential with exact `verified` status and a non-secret evidence reference; the mobile client also needs the public build opt-in.
- **Direct APNs/FCM**: `EnableDirectPush` (default `false`) is a second dark boundary on the same push worker, with a per-platform tenant cutover in `PushProviderCutover` (default all-Expo).
- **SES email**: `EnableEmailWorker` (default `false`) runs the send worker, and an authenticated administrator then enables the email channel on the integrations page. The register records that PR #470 removed the verification-reference and truth-label gate, so the channel is now gated by its enabled flag and this parameter.
- **AWS End User Messaging SMS**: `EnableAwsEumSmsWorker` (default `false`) runs the worker, separate from `ProvisionAwsEumSmsResources`, which provisions the carrier pool; the channel is enabled by an administrator, and carrier registration and per-staff consent still apply.

These behaviors are implemented in [channel workers](../integrations/channel-workers.md) and provisioned in [infrastructure](infrastructure.md). Per `AGENTS.md`, never point a write-capable flow at a live provider without the product owner's explicit instruction in that session.

## Readiness register

`docs/INTEGRATIONS.md` (marked `<!-- psd-eoc:readiness-register -->`; exactly one such marker must exist) is the only current source for deployed-stack, DNS, OIDC, alarm, provider and mobile readiness. It alone states whether the web app, monitoring, OIDC, Groups access, EAS Build/Update/Submit, store installs, each push/email/SMS provider, media/exports, GuardDuty, map tiles, the agent surface and partner first-responder sign-in are `mocked`, `configured-unverified`, `live-verified` or `blocked`, each backed by dated evidence. Rules: update an entry only from retained dated evidence; never infer live state from source or synthesis; runbooks and other docs link to it rather than copy status. This wiki intentionally does **not** restate statuses — read the register. It also holds the records-retention review (schedule sources and dates) behind [media, records and audit](../domain/media-records-and-audit.md).

## Runbooks

`docs/runbooks/README.md` is the index (about 40 procedures). It states that runbooks never authorize a provider write, production change, or notification, and it sends responders to the register for the current environment, deployed resources, alarm coverage, DNS, identity, provider and mobile state before any procedure. Stop conditions mirror the safety rules: real/drill confusion, a real notification bypassing human confirmation, automation able to invoke one of the four human-only actions, student data, a secret, or real recipient data in an unsafe place, provider acceptance presented as delivery, rewritten append-only history, and missing or contradictory current state.

The index groups procedures into start-here, one runbook per CloudWatch alarm family (anchors referenced from alarm descriptions via `psdEoc:monitoringRunbookBaseUrl`; preserve the `### Runbook:` headings in `infra/README.md`), provider and roster response, maintenance and setup, and provider rotation (Expo, SES, SMS, direct push, Google OAuth, API keys). The verifier requires each runbook other than the index to link the readiness register (`../INTEGRATIONS.md`) and forbids dated readiness claims inside runbooks; the index is exempt from the link rule and instead names the register in prose.

Guides for people rather than responders: `docs/guides/first-administrator.md` (getting the first admin admitted — see [identity and access](../domain/identity-and-access.md)) and the iOS/Android install guides. `docs/learnings/` holds dated failure-pattern notes (database, security, test failures, UI, workflow).

## Change recipes and checks

- **Add a tenant value**: add to `infra/cdk.local.example.json` (and `cdk.json` only if shareable), read it via `tenant-context.ts` or `lib/config/deployment.ts`, update the marked list in `docs/CONFIGURATION.md`. Checks: `bun run verify:config`, `bun run verify:docs`, `bun test infra/test/tenant-context.test.ts`.
- **Add an env var read by the server**: put the reader in `lib/config/deployment.ts` (injectable env), add it to `.env.example` if required for local runs, list it in `docs/CONFIGURATION.md`.
- **Record a new provider or deployment observation**: edit only `docs/INTEGRATIONS.md`, with dated evidence; leave runbooks status-free.
- **Escalate** to a full `bun run check` only when a change spans formatting, lint, docs contract and typecheck together; for docs-only edits `bun run verify:docs` is the narrow check.

## Known documentation drift (prefer source)

- `packages/mobile/README.md` still describes a protected per-build allowlist for push registration. It was removed and `docs/CONFIGURATION.md` says it is deliberately absent; see [mobile app](../integrations/mobile-app.md).
- `docs/INTEGRATIONS.md` contradicts itself on the partner pool. Its partner first-responder paragraph still says the `PartnerUserPool*` parameters are `UNCONFIGURED` in production, while its 2026-11-01 entry records a `cdk deploy` that supplied them. Prefer the later dated entry, and confirm the current value against the register before relying on either sentence. The partner pages link to this register rather than restating it ([partner web sign-in](../domain/partner-sign-in.md)).
