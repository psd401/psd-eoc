---
type: Testing Guide
title: Verification and testing
description: How PSD EOC verifies changes - the bun run check gate and its stages, the sharded Bun test runner with a fresh synthetic PostgreSQL database per shard, the database-free test:unit diagnostic subset, mobile native tests, Playwright and Maestro end-to-end suites, and the CI jobs that run them, so a change is validated narrowly and then fully.
tags: [testing, ci, bun, postgres, e2e, gate, verification]
openwiki:
  roles: [testing, delivery, workflow]
  change_kinds: [test, validation, ci]
  source_paths:
    - AGENTS.md
    - package.json
    - scripts/test.ts
    - scripts/test-database.ts
    - scripts/test-preload.ts
    - scripts/test-mobile-native.ts
    - scripts/verify-workspaces.ts
    - scripts/verify-documentation.ts
    - scripts/verify-terraform.ts
    - scripts/check-applied-migrations.ts
    - packages/server/lib/testing/database.ts
    - packages/server/e2e/run.ts
    - packages/mobile/e2e/run.ts
    - .github/workflows/ci.yml
    - .github/workflows/psd-ci.yml
    - .github/workflows/mobile-e2e.yml
    - .github/workflows/terraform.yml
    - compose.test.yml
  symbols: [discoverTestFiles, balanceShards, selectTestFiles, isDatabaseDependentTest, requireFullGateDatabase, requireSyntheticTestDatabaseUrl, testDatabaseProjectName, runTestSuite, runTestDatabaseCommand, countSkippedTests, createDisposableDatabase]
  test_paths:
    - scripts/test.test.ts
    - scripts/test-database.test.ts
    - scripts/verify-workspaces.test.ts
    - scripts/verify-documentation.test.ts
    - scripts/test-mobile-native.test.ts
  invariants:
    - bun run check is the only complete local verification command; bun run test:unit is a database-free diagnostic subset and never a substitute.
    - Every test file under packages, workers, infra and scripts is discovered; a colocated test cannot be committed and never run.
    - Database tests only run against a synthetic loopback database whose name ends in _test; each shard gets a fresh database that is dropped afterwards.
    - The gate fails on runtime-skipped tests in both full and unit-only modes.
    - test:web starts a dev server for manual use; it never exits and asserts nothing.
  validation_commands:
    - bun test scripts/test.test.ts
    - bun run test:unit
verified:
  - by: openwiki/0.9.0
    at: 2026-12-28T08:06:27.130Z
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-6921d21611a7f6a1aa67424f
    resource: repo://.github/workflows/mobile-e2e.yml
  - id: openwiki-source-e63bde7e93caef957f70314b
    resource: repo://.github/workflows/psd-ci.yml
  - id: openwiki-source-2ec11422580d5c42b11b6396
    resource: repo://.github/workflows/security-scan.yml
  - id: openwiki-source-48b66d532319d4a443905cb3
    resource: repo://.github/workflows/terraform.yml
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-1a5920e5e10764f9c94c7019
    resource: repo://compose.test.yml
  - id: openwiki-source-3542ce4b3c3ee9af90c3c1bd
    resource: repo://infra/terraform/state-bootstrap/versions.tf
  - id: openwiki-source-5f1a509a175ec7094c2407f6
    resource: repo://infra/terraform/stateful/versions.tf
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-12897ec145a35af76231b95b
    resource: repo://packages/mobile/e2e/run.ts
  - id: openwiki-source-37b91aea9de43fbef05006c8
    resource: repo://packages/mobile/package.json
  - id: openwiki-source-8feccbf638325c1896d8aa52
    resource: repo://packages/server/e2e/run.ts
  - id: openwiki-source-76d5637ac71baa74e9410cb0
    resource: repo://packages/server/lib/capabilities/records/pdf.test.ts
  - id: openwiki-source-bc75b46a6db8c9e674df79bd
    resource: repo://packages/server/lib/testing/database.ts
  - id: openwiki-source-be80b8bb0c3f3a4106e1484a
    resource: repo://packages/server/package.json
  - id: openwiki-source-bc9df061952283f0d572961d
    resource: repo://scripts/check-applied-migrations.ts
  - id: openwiki-source-46ebd71317b481b14f7641e2
    resource: repo://scripts/test-database.ts
  - id: openwiki-source-f53066c4890a41fabbe16fac
    resource: repo://scripts/test-mobile-native.ts
  - id: openwiki-source-3d4d64d6d99a8cfc1ba16ee1
    resource: repo://scripts/test-preload.ts
  - id: openwiki-source-9acb7c1bc2aa9e7635fcbb57
    resource: repo://scripts/test.ts
  - id: openwiki-source-d2f770de8297f36f9e24ac19
    resource: repo://scripts/verify-terraform.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-28T08:06:27.130Z" }
---

# Verification and testing

PSD EOC has one authoritative verification command, `bun run check`, and many narrow checks that a contributor runs while iterating. Use the narrow check first, then run the gate once before a pull request. The command contract is in [AGENTS.md](../../AGENTS.md#commands) and the contributor guide is in [CONTRIBUTING.md](../../CONTRIBUTING.md). This page explains what each part does and how the pieces fit together; the first local run is covered in the [quickstart](../quickstart.md).

## Command contract

Everything runs through Bun: `bun install --frozen-lockfile`, `bun run <script>`, `bun test`. Never use `npm`, `npx`, or `node`. The complete local sequence for a database-backed verification is:

```sh
bun install --frozen-lockfile
bun run test:db:start   # export the TEST_DATABASE_URL it prints
bun run test:db:migrate
bun run test:db:seed
bun run check           # the complete gate
bun run test:db:stop
```

Three commands are easy to misuse:

- `bun run check` is the complete gate. Nothing else substitutes for it before a pull request.
- `bun run test:unit` is a database-free diagnostic subset. It runs the test runner in unit-only mode and then the native mobile tests. It does not run the format, lint, documentation, Terraform, typecheck, or build stages and does not start PostgreSQL. A green `test:unit` says nothing about the gate.
- `bun run test:web` (`scripts/test-database.ts web`) starts the server's `next dev` on `127.0.0.1:3000` against the synthetic database for manual use. It never exits and asserts nothing.

## The gate: `bun run check`

`check` runs these stages in order; the first failing stage stops the chain:

1. `format:check`: Prettier over `package.json`, `tsconfig.base.json`, the ESLint and Prettier configs, `compose.test.yml`, `.github`, `packages`, `workers`, `infra`, `scripts`, `docs`, the root Markdown files, and `AGENTS.md`/`CLAUDE.md`.
2. `lint`: `eslint . --max-warnings 0`. Suppression comments are not an accepted way to pass lint or typecheck.
3. `verify:config`: the example configuration contract (`scripts/verify-example-config.ts`).
4. `verify:docs`: the documentation contract over repository Markdown ([configuration and readiness](../operations/configuration-and-readiness.md#documentation-contracts-why-docs-edits-can-fail-the-gate)).
5. `verify:terraform`: credential-free Terraform checks for the AWS roots (see [repository-level contracts](#repository-level-contracts)).
6. `typecheck`: `verify:workspaces`, then every workspace's `typecheck`. The infra workspace's typecheck also synthesizes the example district.
7. `build`: the Next.js production build of `packages/server`.
8. `test:full`: `scripts/test.ts` (sharded Bun suite in full mode), then `test:mobile`.

The gate needs Docker (for the synthetic PostgreSQL service), Bun 1.4.2, and Poppler's `pdftotext`. The full mode refuses to run without a usable `pdftotext`, so PDF assertions cannot silently skip.

```mermaid
flowchart LR
  A[format:check] --> B[lint]
  B --> C[verify:config]
  C --> D[verify:docs]
  D --> T[verify:terraform]
  T --> E[typecheck + verify:workspaces]
  E --> F[build server]
  F --> G[test.ts sharded Bun tests]
  G --> H[test:mobile native-config + jest]
```

Caption: the order of `bun run check`; a failure in any stage stops the remaining stages.

## Test runner (`scripts/test.ts`)

`scripts/test.ts` is the orchestrator for the Bun test suite. It is not a plain `bun test` wrapper.

- **Discovery.** `discoverTestFiles` walks `packages`, `workers`, `infra`, and `scripts` for files matching `*.test.ts(x)` or `*.spec.ts(x)`. It skips `node_modules`, `.git`, `.next`, `ios`, `android`, and `cdk.out`. `scripts` is included on purpose: a colocated test had once been written and committed without ever running.
- **Sharding.** `balanceShards` distributes the files across shards using a longest-first heuristic on file size, so the shards finish at about the same time. The default is `min(6, hardwareConcurrency - 2)`; `--shards N` overrides it with an integer from 1 to 16. Each shard is a separate `bun test` process whose stdout and stderr are captured and summarized.
- **Database per shard.** In full mode the runner creates one database per shard (`psd_eoc_shard<N>_test`) on the server named by `TEST_DATABASE_URL`, and each shard's `TEST_DATABASE_URL` and `DATABASE_URL` point at its own database. Shard databases are dropped after the run. The runner also drops any leftover database whose name matches the `psd_eoc_%_test` pattern (other than `psd_eoc_test`). This makes suites that assert fresh-migration or fresh-seed state deterministic, because no other suite has written to their database.
- **Cluster roles are created once.** Before any shard starts, `createClusterRoles` scans the migration files for `CREATE ROLE` statements and creates each role that does not yet exist. This serializes a step that is cluster-wide: `pg_roles` is shared by every database on the server, so parallel shards migrating at the same time would otherwise race to create the same role. Migrations remain the source of truth for the roles; applied migration files are not edited to work around the race.
- **Modes.** `--unit-only` (the `test:unit` path) excludes every file whose source reads `process.env.TEST_DATABASE_URL` (`isDatabaseDependentTest`) and does not require a database. The full mode calls `requireFullGateDatabase`, which requires a `TEST_DATABASE_URL` that passes the synthetic-database guard, and requires `pdftotext`.
- **Skips fail the run.** `countSkippedTests` totals the skip counts in each shard's stderr. Any skipped test makes the run exit non-zero, in both modes. Intentional database exclusion happens through unit-only discovery, not through runtime skips. Because `pdf.test.ts` skips its rendering tests when `pdftotext` is missing, a unit-only run on a machine without Poppler also fails. The `psd-ci.yml` workflow installs `poppler-utils` for this reason.

```mermaid
flowchart TD
  D[discoverTestFiles under packages, workers, infra, scripts] --> M{mode}
  M -- unit-only --> X[exclude files that read TEST_DATABASE_URL]
  M -- full --> G[requireFullGateDatabase and pdftotext check]
  G --> C[createShardDatabases and createClusterRoles]
  X --> S[balanceShards by file size]
  C --> S
  S --> R[parallel bun test per shard with its own database]
  R --> K{any shard failed or any test skipped}
  K -- yes --> F[exit 1]
  K -- no --> P[exit 0 after dropping shard databases]
```

Caption: the lifecycle of one `scripts/test.ts` run.

## Synthetic database (`scripts/test-database.ts`)

The database commands are `test:db:start`, `test:db:migrate`, `test:db:seed`, `test:web`, and `test:db:stop`, all routed through `scripts/test-database.ts`.

- **start** launches `compose.test.yml` (a `postgres:16-alpine` service with synthetic credentials bound to `127.0.0.1` on a random host port) under a Docker Compose project name derived from the worktree path (`testDatabaseProjectName`). It then reads the bound port, writes the connection string into two git-ignored `.env.local` files (the repository root and `packages/server`), and prints the `TEST_DATABASE_URL` to export. Each generated file starts with a marker line, so the script can recognize files it generated. Start refuses to run if an unmanaged `.env.local` already exists, if only one of the two files is present, or if ambient `DATABASE_*` or `TEST_DATABASE_URL` values conflict with the generated ones. If startup fails after Compose has begun, the rollback removes the generated files and stops the project.
- **migrate** and **seed** run `db:migrate` (`bun drizzle/migrate.ts`) and `db:seed` (`bun db/seed.ts`) in `packages/server`, with the child environment rebuilt from the generated values. Ambient database variables are removed first, so the child cannot reach a database other than the synthetic one.
- **web** runs `next dev` in `packages/server` on `127.0.0.1:3000` with the same pinned environment. The CI `gate` job uses it to confirm the documented first-run path serves the login page.
- **stop** runs `docker compose down --volumes` for the project and removes the generated files. Files the script did not generate are left alone.

Two guards keep these commands on synthetic data. In `packages/server/lib/testing/database.ts`, `requireSyntheticTestDatabaseUrl` accepts only `postgres:` or `postgresql:` URLs whose host is loopback (`127.0.0.1`, `[::1]`, or `localhost`), whose database name ends in `_test` or `-test`, and that carry no query or fragment. A remote host is accepted only when the operator sets `PSD_EOC_ALLOW_REMOTE_TEST_DATABASE=true`. Suites that need their own database use `createDisposableDatabase`, which creates a uniquely named `<prefix>_<uuid>_test` database and drops it when the suite finishes. The learning record [pin synthetic commands to the validated environment](../../docs/learnings/security/2026-08-25-pin-synthetic-commands-to-validated-environment.md) explains why the commands pin their environment.

```mermaid
stateDiagram-v2
  [*] --> Stopped
  Stopped --> Running: test:db:start (writes generated .env.local files)
  Running --> Running: test:db:migrate / test:db:seed / test:web (pinned environment)
  Running --> Stopped: test:db:stop (compose down --volumes, removes generated files)
  Running --> Stopped: start fails after compose (rollback)
```

Caption: the synthetic database lifecycle. Migrations and seeds only run against the database that `start` generated.

## Synthetic district preload

`bunfig.toml` preloads `scripts/test-preload.ts`, which sets synthetic deployment values (`GOOGLE_OIDC_APPLICATION_ORIGIN`, `GOOGLE_OIDC_HOSTED_DOMAIN`, `PSD_EOC_DISPLAY_TIME_ZONE`, `PSD_EOC_IOS_BUNDLE_ID`, `PSD_EOC_ORGANIZATION_NAME`) with `??=`, so an explicit environment value wins. The hosted domain and origin use the reserved `.invalid` top-level domain, so the suite cannot reach a real host, inbox, or account. A test that checks behavior when a value is missing or malformed passes its own environment to the reader, so the preload does not mask fail-closed checks. `packages/server/bunfig.toml` repeats the preload for runs started inside that directory.

The shard processes are started with a temporary Bun config outside the repository that has no preload, because Bun 1.2.23 drops nested-subprocess output when a preload is active; the orchestrator has already applied the synthetic environment before it spawns them.

## Test naming and what each kind needs

Test files are classified by their name and location, and the classification determines what they need to run.

| Suffix / location | Meaning | Needs |
| --- | --- | --- |
| `*.test.ts` | Unit or contract test, usually with in-memory stores | nothing |
| `*.database.test.ts`, `*.integration.test.ts` | Real PostgreSQL through `TEST_DATABASE_URL` | `bun run test:db:start` |
| `packages/server/drizzle/*.integration.test.ts`, `migration-chain.test.ts` | Migration chain, roster immutability, driver reconnect and close behavior | database |
| `*.test.tsx`, `packages/mobile/native-tests/*.native.tsx` | React and Jest native tests | `bun run test:mobile` |
| `packages/server/e2e/*.flow.ts` with `run.ts` | Playwright operator browser flows against a built server, synthetic only | database, Chromium |
| `packages/mobile/e2e/` | Maestro iOS and Android synthetic journeys | simulator or emulator, Maestro |
| `test:e2e:issue-NN` scripts | Retained per-issue acceptance runs that write evidence under `.verification` | varies; conditional |

Structural guard tests protect boundaries that are easy to blur. `capabilities/execution-boundary.test.ts` checks lower-tier invocation allowlists, `contracts/human-only-agent-surface.test.ts` checks the human-only surface, `schema-enums.test.ts` and `schema-exports.test.ts` check the schema, and `capability-derived-views.test.ts` checks derived views (see the [capability engine](../architecture/capability-engine.md)). `agent-key-grants.test.ts` and the `mcp` manifest tests cover the agent surface ([agent API and MCP](../integrations/agent-api-and-mcp.md)).

Write tests for real and drill separation, and for the human-only boundary, whenever a change could blur them. See the [event lifecycle](../domain/event-lifecycle-and-activation.md) for the rules that those tests protect. The product rules are in [AGENTS.md](../../AGENTS.md#automation-never-does): no automated run may start a real incident, send a real notification, issue a real all-clear, or close a real event, and mocks and synthetic targets are always allowed.

## Mobile native tests (`test:mobile`)

`test:mobile` runs `native-config:check` in `packages/mobile` and then `scripts/test-mobile-native.ts`, which runs the package's Jest native configuration (`test:native`) with JSON output. The script fails when any test is pending, so a skipped native test cannot pass the gate. `test:full` and `test:unit` both end with `test:mobile`, so the native tests run in both modes. The mobile package's own `test` script also runs its Bun tests, but the root gate calls the native path directly.

## End-to-end suites

There are two kinds of end-to-end suite. Both are synthetic-only and both are optional locally, because they need more than the gate does.

**Browser flows (Playwright).** `packages/server/e2e/run.ts` drives operator and partner browser flows against a built server. Its Playwright configuration reads `PSD_EOC_E2E_SERVER_MODE`, which is `development` by default and `production` in the CI browser job. `test:e2e:issue-340` runs the flow set; `PSD_EOC_E2E_UPDATE_EVIDENCE=true` (the `:update-evidence` variants) rewrites the retained evidence under `.verification`. Partner flows cover sign-in, passkeys (using a virtual authenticator), access, alert settings, event participation, and audience; they are described in [partner web sign-in](../domain/partner-sign-in.md), [partner access](../domain/partner-access.md), [partner alert settings](../domain/partner-alert-settings.md), [capability engine](../architecture/capability-engine.md#partner-sessions-and-the-allowlist), and [partner audience](../domain/partner-audience.md). These flows need PostgreSQL and Chromium.

**Mobile journeys (Maestro).** `packages/mobile/e2e/run.ts <ios|android>` builds a synthetic development client with `expo prebuild` and `expo run`, installs it on a simulator or emulator, and runs the Maestro flows with `--format JUNIT` output. The run is marked as a drill (`classification=drill`, synthetic roster, provider-free notification, push registration disabled), and it refuses to run unless the synthetic-only environment is set. `test:e2e:mobile:partner` runs the partner equivalent through `partner-run.ts`. `test:e2e:mobile:verify` checks the provider-free harness without a device. Because a behavior change must be verified on both platforms, the [AGENTS.md](../../AGENTS.md#how-to-work) rule applies: run `bun packages/mobile/e2e/run.ts ios` and `android`. See the [mobile app](../integrations/mobile-app.md) for the app itself.

**Issue verification scripts.** `test:e2e:issue-278` (`scripts/verify-issue-278.ts`) and `test:e2e:issue-43` (`scripts/verify-issue-43.ts`) are provider-free lifecycle and direct-push cutover checks. The CI gate job runs both after `check`.

## Repository-level contracts

These checks run inside the gate and catch structural drift that a unit test would not see.

- `verify:workspaces` (`scripts/verify-workspaces.ts`) checks that every TypeScript source belongs to a workspace package, that every package with TypeScript is listed in the root `workspaces`, and that each has a `typecheck` script and a `tsconfig.json`. A new package or script directory therefore needs a root `package.json` workspace entry. The server's `tsconfig.json` names `app/.well-known/**/*.ts` explicitly beside `**/*.ts`, so a new file under a dot-directory needs the same explicit include.
- `verify:docs` (`scripts/verify-documentation.ts`) checks the repository's Markdown, excluding the generated `openwiki/` tree. Its tests include the rule that no workflow deploys the CDK stack or its images ([infrastructure](../operations/infrastructure.md#deploy-model-and-ordering)).
- `verify:terraform` (`scripts/verify-terraform.ts`) runs `init -backend=false`, `fmt -check`, `validate`, and `test` for each AWS Terraform root, `infra/terraform/state-bootstrap` and `infra/terraform/stateful`. It uses a local `terraform` only when its major and minor versions match the root's `versions.tf` constraint (`~> 1.17.0` in both AWS roots), and otherwise runs the matching `hashicorp/terraform:1.17` Docker image. Providers are mocked, so the Terraform tests read and use no cloud credential. The partner pool's mocked plan is described in [infrastructure](../operations/infrastructure.md#partner-first-responder-directory-terraform-stateful-root). The bootstrap root's mocked runs in `infra/terraform/state-bootstrap/tests/bootstrap.tftest.hcl` pin the CI role trust, the permissions boundary, the read-only plan policy, and the state bucket writers ([Terraform state bootstrap and CI](../operations/terraform-ci-pipeline.md)). The Firebase root under `infra/gcp/firebase` is tested separately under `infra/test/gcp`.
- `scripts/check-applied-migrations.ts <base> <head>` refuses edits or deletions to migrations and journal entries that already exist on the base branch. It runs only in the CI `migrations` job, on pull requests ([data model](../domain/data-model.md)).

## CI (`.github/workflows/ci.yml`)

CI runs on pull requests to `main` (types `labeled`, `opened`, `reopened`, `synchronize`) and concurrency-cancels superseded runs. Checks are not re-run after merge.

- **`changes`** classifies the pull request diff with `git diff` against the base and head SHAs. It sets three outputs: `code`, `mobile`, and `workflows`. Documentation, `.github/*` files, `CODEOWNERS`, and the license do not set `code`; a change under `packages/mobile/`, `bun.lock`, or `package.json` sets `mobile` and `code`; any other file sets `code`. A push event sets all three to true. Because `code` gates the browser job and `mobile` gates the mobile job, a docs-only pull request skips them.
- **`gate`** ("README fresh-clone and repository gate") runs for every pull request, including documentation-only changes, because current documentation is part of the format contract. It installs Bun 1.4.2, Poppler, and Terraform 1.17.3 (for the credential-free plan tests, which match the `~> 1.17.0` root constraint), starts the synthetic database, migrates and seeds it, starts `test:web`, and waits until `/login` returns 200 and contains the reserved example school name. It then runs `bun run check`, `test:e2e:issue-278`, `test:e2e:issue-43`, synthesizes a second-district infrastructure configuration with `bun run --cwd infra synth:example`, and stops the database under `if: always()`.
- **`migrations`** runs `check-applied-migrations.ts` against the pull request's base and head SHAs. It is the only job that enforces the append-only migration rule.
- **`workflows`** runs actionlint (in Docker) only when a workflow file changes.
- **`browser`** installs Chromium, builds the production server, runs `test:e2e:issue-340` with `PSD_EOC_E2E_SERVER_MODE=production` against a Postgres service container, and uploads the Playwright artifacts on failure. It runs when `code` is true.
- **`mobile`** runs when `mobile` is true: Expo dependency compatibility (`expo:check`), the shared React runtime check (`react:check`), native project generation without installing dependencies (`prebuild:check`), and greps of the generated native safety configuration (bundle identifier, Android notification channel, removed storage and overlay permissions, light interface style, and the iOS push entitlement).
- **`native-e2e`** calls the reusable `mobile-e2e.yml` only for pull requests that carry the `mobile-e2e` or `direct-push-cutover` label and where `code` or `workflows` is true. `mobile-e2e.yml` can also be started directly with its own `workflow_dispatch` trigger, which bypasses this label gate. macOS runners are expensive, so this suite is label-gated on pull requests.

`psd-ci.yml` is the organization-standard PSD CI workflow. It runs on `pull_request` only and calls the reusable `PSD401/.github` `reusable-psd-ci.yml` workflow pinned to v1.29.2 (commit `a594985ffcf81b44a05981798ae692aef4a1de0a`). Its install command installs `poppler-utils` and runs `bun install --frozen-lockfile`. Its lint command is `bun run format:check && bun run lint && bun run verify:config && bun run verify:docs`, the static half of the gate. Its test command is `bun run test:unit`, the database-free subset. It does not run `bun run check`; the `gate` job in `ci.yml` is the pull request check that covers the full gate.

`mobile-e2e.yml` (`workflow_call` and `workflow_dispatch` only) runs two jobs. The iOS job runs on `macos-latest` and the Android job on `ubuntu-latest`. Both verify the provider-free harness, then run `packages/mobile/e2e/run.ts` for their platform. Maestro 2.7.0 is downloaded from its release URL and verified against a pinned SHA-256 before use. The Android job builds a debug development client for `x86_64`, creates an Android 35 emulator, and runs the suite; both jobs upload their evidence as artifacts. The workflow sets `EXPO_PUBLIC_PSD_EOC_SYNTHETIC_*` fixtures and `PSD_EOC_E2E_SYNTHETIC_ONLY=true`.

`security-scan.yml` is a separate reusable-workflow caller, not a gate stage. It runs on pull requests, pushes to `main`, a weekly schedule, and manual dispatch, and calls the `PSD401/.github` `reusable-security-scan.yml` workflow pinned at v1.29.0 (see the pins below).

`.github/workflows/terraform.yml` is the plan-on-`main` and production-approved apply workflow. It is not a pull request check and has no unit test. It installs Terraform 1.17.3 and checks out the plan-sealing helpers from `PSD401/.github` at the commit labelled v1.26.0 (see the pins below). See [Terraform state bootstrap and CI](../operations/terraform-ci-pipeline.md#change-navigation).

### Action pinning

Every third-party `uses:` reference in the workflow files is pinned to a full 40-character commit SHA with a version comment (for example `actions/checkout@3d3c42e5… # v7.0.1`). The reusable `PSD401/.github` workflows are pinned the same way, and each pin is a SHA with a version comment:

- `psd-ci.yml` calls `reusable-psd-ci.yml` at v1.29.2 (commit `a594985ffcf81b44a05981798ae692aef4a1de0a`).
- `security-scan.yml` calls `reusable-security-scan.yml` at v1.29.0 (commit `0747593cbb2afc27ba2c261b9277ec1b1e37564d`).
- `terraform.yml` checks out the plan-sealing helpers (`scripts/iac/`) from `PSD401/.github` at commit `01867439a568873fa0dbb1b1af054a6a68865f40`, labelled v1.26.0. That checkout is not the psd-ci pin; the v1.26.0 label applies only to the helper checkout.

The one unpinned reference is the local `./.github/workflows/mobile-e2e.yml` call in `ci.yml`, which is a file in this repository. Nothing in this repository's scripts or tests enforces the pinning (no script or test contains a `uses:` reference), so when you add or bump an action, pin it to a SHA yourself and keep the version comment. The rhysd/actionlint container image in the `workflows` job is pinned by digest instead.

## Narrowest validation by change area

Run the first command in the row while iterating. Escalate to the second when the row's condition holds.

| Changed | Run first | Escalate when |
| --- | --- | --- |
| A single server lib module | `bun test <path>.test.ts` (add `--bail` while iterating) | it has a `.database.test.ts` sibling; then start the synthetic database |
| Partner audience, partner notification slice, or partner population (`packages/server/lib/partners/audience.ts`, `start-preview.ts`, `events.ts` partner slice, `migration-0063`) | `bun test packages/server/lib/capabilities/events.test.ts packages/server/lib/notify/email-runtime-store.test.ts` | the pinned set or a partner schema or migration changes: `bun test packages/server/lib/partners/audience.database.test.ts` and `bun test packages/server/drizzle/migration-0063.integration.test.ts`; see [partner audience](../domain/partner-audience.md#validation) |
| Partner delivery at send time (`packages/server/lib/partners/delivery.ts`), partner SES routing (`workers/email/ses-events.ts`) | `bun test workers/email/ses-events.test.ts workers/email/ses-adapter.test.ts` | a store or resolver changes: `bun test packages/server/lib/partners/delivery.database.test.ts`; a schema or grant change also runs the `0065` role test in the same file |
| Contracts schema | `bun test packages/contracts/src`, then `bun run --cwd packages/server typecheck` | consumers in mobile, MCP, or workers change: typecheck those workspaces (`bun run typecheck`) |
| Worker | `bun test workers/<channel>` | a durable store or route is involved: the matching server `*.integration.test.ts` (send-time currency: `packages/server/lib/notify/batch-lifecycle.integration.test.ts`, `email-runtime-store.integration.test.ts`) |
| Mobile logic | `bun test packages/mobile/src/<area>`; native screens with `bun run --cwd packages/mobile test:native -- --testPathPattern <name>` | a behavior change: both `bun packages/mobile/e2e/run.ts ios` and `android` |
| Infra | `bun test infra/test/<file>`; `bun run --cwd infra synth:example` | the whole stack is asserted: `bun test infra/test/stack` |
| Partner passkey (`packages/server/lib/auth/partner-passkey*.ts`, `app/(auth)/auth/partner/passkey/`), native partner endpoints (`app/api/auth/mobile/partner/`), or the partner contract (`packages/contracts/src/partner-passkey.ts`, `partner-sign-in.test.ts`) | `bun test packages/server/lib/auth/partner-passkey.test.ts packages/server/lib/auth/partner-passkey-enrollment.test.ts packages/contracts/src/partner-passkey.test.ts packages/contracts/src/partner-sign-in.test.ts packages/server/app/api/auth/mobile/partner/route.test.ts packages/server/app/api/auth/mobile/partner/passkey/route.test.ts packages/contracts/src/mobile-partner-passkey.test.ts packages/mobile/src/lib/auth/partner-passkey-client.test.ts` | the native screen changes (`packages/mobile/native-tests/partner-passkey-offer.native.tsx`, `bun run --cwd packages/mobile test:native -- --testPathPattern partner`); the passkey route or its database-backed sign-in changes: `bun test "packages/server/app/(auth)/auth/partner/passkey/route.test.ts"` and `bun test packages/server/lib/auth/partner-sign-in.database.test.ts`; the browser flow `partner-passkey.flow.ts` needs Chromium; see [partner web sign-in](../domain/partner-sign-in.md#focused-tests) |
| App association documents (`packages/server/lib/config/app-association.ts`, `app/.well-known/`), store identity keys, `packages/mobile/app.config.ts` | `bun test packages/server/lib/config/app-association.test.ts packages/server/lib/config/deployment.test.ts packages/mobile/scripts/distribution-config.test.ts` | the stack's environment changes: `bun test infra/test/stack/psd-eoc-stack.test.ts`; see [configuration and readiness](../operations/configuration-and-readiness.md#mobile-app-association-documents) |
| Web footer store links (`packages/server/lib/config/store-listings.ts`, `app/nav/store-links-footer.tsx`) | `bun test packages/server/lib/config/store-listings.test.ts packages/server/app/nav/store-links-footer.test.tsx` | the App Store ID key or stack environment changes: also `bun test infra/test/stack/psd-eoc-stack.test.ts`; see [store links in the web footer](../operations/configuration-and-readiness.md#store-links-in-the-web-footer) |
| AWS Terraform (`infra/terraform/**`) | `bun run verify:terraform` | the stack's partner parameters or secret path change: also `bun test infra/test/stack/psd-eoc-stack.test.ts`; a CI role, boundary, or state-bucket change: the bootstrap runs in `infra/terraform/state-bootstrap/tests/bootstrap.tftest.hcl` are part of the same command |
| Terraform CI workflow or helper scripts (`.github/workflows/terraform.yml`, `.github/scripts/terraform-*.sh`) | `bun test scripts/verify-documentation.test.ts` (the workflow deploy guard) and `bun run verify:terraform` for the HCL the workflow runs | never run the workflow or a real plan to validate; the `.github/*` path filter skips the code gate for these files, so review them by hand |
| SES readiness check (`infra/src/ops/ses-*.ts`) | `bun test infra/test/ses-operations.test.ts` (fake SES API; no credentials, no send) | the SES configuration set or event types change: also `bun test infra/test/stack/psd-eoc-stack.test.ts`; a partner-set change is covered by the `reports a partner set that is missing or unwatched` case in the same file |
| Docs | `bun run verify:docs` | none |
| Formatting | `bun run format:check` (or `bun run format` to fix) | none |

Do not run the full gate or the end-to-end suites by default. Run `bun run check` before a pull request, and run it sooner when a change crosses package boundaries, touches migrations or seed data, affects the Next.js build output (the production build is exercised by the `browser` and `build` stages), or changes a public contract used by several runtimes. Run `bun run test:unit` only as a quick database-free diagnostic, never as the final check.
