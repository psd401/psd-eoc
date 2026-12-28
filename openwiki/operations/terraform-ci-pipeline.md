---
type: Operations Guide
title: Terraform state bootstrap and CI apply pipeline
description: The one-time local state-bootstrap root, the GitHub Terraform workflow that plans on main and applies a saved plan from the production environment, and the first-apply procedure for the partner stateful root.
tags: [terraform, github-actions, aws, iam, state, operations, ci]
openwiki:
  roles: [operations, delivery]
  change_kinds: [terraform, ci, iam, state]
  source_paths:
    - infra/terraform/state-bootstrap
    - .github/workflows/terraform.yml
    - .github/scripts/terraform-tenant.sh
    - .github/scripts/terraform-plan-summary.sh
    - scripts/verify-terraform.ts
  symbols: [aws_iam_role.plan, aws_iam_role.apply, aws_iam_policy.boundary, aws_s3_bucket_policy.state, aws_kms_key.state]
  test_paths:
    - infra/terraform/state-bootstrap/tests/bootstrap.tftest.hcl
  invariants:
    - The plan role trusts only refs/heads/main, and the apply role trusts only the production environment.
    - Only the apply role and break-glass roles may write the stateful state or its lock file.
    - The workflow applies only the saved plan it produced, encrypted before upload, after production approval.
    - No pull request job receives AWS credentials.
  validation_commands:
    - bun run verify:terraform
verified:
  - by: openwiki/0.9.0
    at: 2026-12-28T08:06:27.130Z
sources:
  - id: openwiki-source-c42efd60bf03f1830172766a
    resource: repo://.github/scripts/terraform-plan-summary.sh
  - id: openwiki-source-35abf9f85d811f24c8eb1f5a
    resource: repo://.github/scripts/terraform-tenant.sh
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-48b66d532319d4a443905cb3
    resource: repo://.github/workflows/terraform.yml
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-a44d362c55971b591e98557a
    resource: repo://docs/INTEGRATIONS.md
  - id: openwiki-source-5b0f73d98fe5fa2e2a6782f5
    resource: repo://infra/terraform/state-bootstrap/boundary.tf
  - id: openwiki-source-d52a8ddad98175ae912ff73f
    resource: repo://infra/terraform/state-bootstrap/permissions.tf
  - id: openwiki-source-8d6242011c65084b0c517f32
    resource: repo://infra/terraform/state-bootstrap/roles.tf
  - id: openwiki-source-53ea99bf61beb59cdba78657
    resource: repo://infra/terraform/state-bootstrap/state.tf
  - id: openwiki-source-2c1b5a192303e8e23ca9411d
    resource: repo://infra/terraform/state-bootstrap/tests/bootstrap.tftest.hcl
  - id: openwiki-source-9c983c19d6fc4ca09c8a3a59
    resource: repo://infra/terraform/state-bootstrap/variables.tf
  - id: openwiki-source-3542ce4b3c3ee9af90c3c1bd
    resource: repo://infra/terraform/state-bootstrap/versions.tf
  - id: openwiki-source-5f1a509a175ec7094c2407f6
    resource: repo://infra/terraform/stateful/versions.tf
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-a6b57bc1d3c382e6d2ab0c7b
    resource: repo://scripts/verify-documentation.test.ts
  - id: openwiki-source-d2f770de8297f36f9e24ac19
    resource: repo://scripts/verify-terraform.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-28T08:06:27.130Z" }
---

# Terraform state bootstrap and CI apply pipeline

<!-- openwiki: broken internal link [infrastructure.md#terraform-migration-plan-phase-1-built-not-applied] heading anchor "terraform-migration-plan-phase-1-built-not-applied" does not exist in "infrastructure.md". Fix the href or restore the target, then delete this comment. -->
Read this before changing `infra/terraform/state-bootstrap`, `.github/workflows/terraform.yml`, or the two helper scripts in `.github/scripts/`. The partner responder pool that this pipeline applies is described in [infrastructure](infrastructure.md#partner-first-responder-directory-terraform-stateful-root); the migration that gives the pipeline its purpose is in [infrastructure](infrastructure.md#terraform-migration-plan-phase-1-built-not-applied).

## Apply authority

Terraform applies only from CI. The pull request shows the plan, a GitHub `production` environment approval gates the apply, and the apply runs through an OIDC role pinned to that environment. Nobody applies Terraform locally and nobody holds long-lived cloud keys. The one exception is the one-time apply of `infra/terraform/state-bootstrap`, which the product owner runs once to create the state bucket and the CI roles ([AGENTS.md](../../AGENTS.md), "Production"). Agents prepare plans and commands but never run `apply`, `deploy`, or `import` against a real account, and never apply `state-bootstrap`.

## What is built and what is not applied

The pipeline is phase 1 of the [migration plan](../../docs/terraform-migration-plan.md). Its code exists and the readiness register records these live runs: a product-owner `state-bootstrap` apply; a 2026-10-24 `production` run of the workflow that partly applied the stateful root and then failed, because tagging Cognito's email service-linked role needs `iam:TagRole`, which the apply role does not have; a 2026-11-01 approved apply that failed at `CreateUserPool` because the pool's first-factor list lacked `PASSWORD`; a later approved apply on 2026-11-01 that created the pool; and a 2026-11-17 Terraform run that replaced the owner mail subscription (see [infrastructure](infrastructure.md#partner-first-responder-directory-terraform-stateful-root) and the readiness register's "Partner first-responder sign-in" section in [docs/INTEGRATIONS.md](../../docs/INTEGRATIONS.md)). The register's older "never run" sentences conflict with these dated runs. The two READMEs ([state-bootstrap](../../infra/terraform/state-bootstrap/README.md), [stateful](../../infra/terraform/stateful/README.md)) are setup procedures and do not record live state, so the register is the place to check it.

## State bootstrap root (`infra/terraform/state-bootstrap`)

This root creates what CI needs before it can plan or apply `infra/terraform/stateful`. Its state is local (`backend "local"` in `versions.tf`) and is meant to stay outside the repository; it holds no secret. The product owner applies it once, from an administrator session, and no agent runs it (psd-dev-standards 08 PR flow 5).

| File | Owns |
| --- | --- |
| `state.tf` | The state bucket `psd-eoc-tfstate-<account>`, the KMS key with alias `alias/psd-eoc-tfstate` (rotation on, `prevent_destroy`), versioning, SSE-KMS, public access block, `BucketOwnerEnforced`, a TLS-only deny, a bucket policy, and a 365-day noncurrent-version expiry. |
| `roles.tf` | `aws_iam_role.plan` and `aws_iam_role.apply`, both assumed through the account's existing GitHub OIDC provider, which this root reads and never changes. |
| `permissions.tf` | `aws_iam_policy.read` (attached to both roles) and `aws_iam_policy.apply` (attached only to the apply role). |
| `boundary.tf` | `aws_iam_policy.boundary`, the permissions boundary on both roles. |
| `outputs.tf` | `state_bucket`, `state_kms_key_arn`, `plan_role_arn`, `apply_role_arn`. None is secret. |

### Trust and who may write state

- **Plan role** (`psd-eoc-<env>-github-terraform-plan`): trusts only the subject `<github_subject_prefix>:ref:refs/heads/main`. Pull requests never get it, because a pull request can rewrite the workflow it runs and the stateful state holds the partner app-client secret.
- **Apply role** (`psd-eoc-<env>-github-terraform-apply`): trusts only `<github_subject_prefix>:environment:production`. The trust uses GitHub's immutable subject form (`repo:<owner>@<id>/<repo>@<id>`, PR flow 4), which the `github_subject_prefix` validation in `variables.tf` enforces.
- The bucket policy denies `s3:PutObject`, `s3:DeleteObject` and `s3:DeleteObjectVersion` on `psd-eoc/terraform/stateful.tfstate` and its `.tflock` unless the caller is the apply role or a `break_glass_role_arns` entry. The plan role plans with `-lock=false`, so it needs no write.
- Both roles set `max_session_duration = 3600`.

### Permissions

- The read policy is what a plan calls: `s3:GetObject` and `s3:ListBucket` on the state, `kms:Decrypt` on the state key by alias, Cognito `DescribeUserPool`, `DescribeUserPoolClient`, `GetUserPoolMfaConfig` and `ListTagsForResource` on the pool, SES identity and configuration-set reads, SNS reads on `psd-eoc-*` topics, KMS reads limited to keys tagged `psd:application = psd-eoc`, and `secretsmanager:GetSecretValue` on `/psd-eoc/partner-user-pool-client*`. The plan role reads the secret because a refresh reads back the secret version the stateful root writes (see [infrastructure](infrastructure.md#partner-first-responder-directory-terraform-stateful-root)).
- The apply policy adds writes, scoped by name prefix (`psd-eoc-*` configuration sets and topics) or by the `psd:application = psd-eoc` tag (KMS keys). The one role CI may create is Cognito's email service-linked role, limited by `iam:AWSServiceName = email.cognito-idp.amazonaws.com`.
- The boundary is a ceiling. It denies IAM users and access keys, role and policy creation or attachment, changes to the two CI roles and their policies, audit and config stops, organization and account actions, changes to the state alias, key policy and bucket, and any regional request outside `aws_region` and `ses_region` (IAM, STS and Support are exempt).

## GitHub Terraform workflow (`.github/workflows/terraform.yml`)

```mermaid
sequenceDiagram
  participant Dev as Merged change on main
  participant Plan as plan job (main only)
  participant Gate as production environment
  participant Apply as apply job
  Dev->>Plan: push to main on stateful, workflow or scripts
  Plan->>Plan: write tenant config with masked values
  Plan->>Plan: assume plan role and run terraform plan with lock off
  Plan->>Plan: write summary, then seal the plan with age and upload it if changes
  Plan->>Gate: apply job waits for approval
  Gate->>Apply: reviewer approves
  Apply->>Apply: assume apply role and open the sealed plan with age
  Apply->>Apply: terraform apply the saved plan
```

Caption: a plan is produced and reviewed on `main`, then the exact saved plan is applied after approval.

- **Triggers:** `push` to `main` filtered to `infra/terraform/stateful/**`, the workflow file and `.github/scripts/terraform-*.sh`, plus `workflow_dispatch` (used for the first apply, which needs no code change). There is no `pull_request` trigger; pull requests get only the credential-free `bun run verify:terraform` in the gate.
- **Concurrency:** group `terraform-stateful` with `cancel-in-progress: false`, so runs queue and each saved plan is never stale.
- **Terraform version:** the plan and apply jobs both install Terraform `1.17.3` through `hashicorp/setup-terraform`, and the two roots pin `required_version = "~> 1.17.0"`. The workflow pin and the roots' line change together; `verify-terraform` derives the minor line from each root's `versions.tf`.
- **Plan job:** runs only on `refs/heads/main`. `terraform-tenant.sh` writes `backend.hcl` and `stateful.tfvars` from the `TERRAFORM_STATEFUL_BACKEND_HCL` and `TERRAFORM_STATEFUL_TFVARS` secrets into `$RUNNER_TEMP`, masks each quoted value and 12-digit account id with `::add-mask::` before anything prints (values shorter than four characters are not masked), and exports `STATE_REGION` from the backend's `region` line. The plan exits 0 for no changes and 2 for changes (`-detailed-exitcode`); other codes fail.
- **Summary:** `terraform-plan-summary.sh` writes a Markdown table of each changed resource's address and actions from `plan.json`, never values. It warns when any resource would be deleted or replaced, which needs explicit human approval under psd-dev-standards 08.
- **Saved plan:** sealed with age (installed by `install_age.sh` from the same PSD401/.github checkout, SHA-256 checked) by `scripts/iac/plan_seal.py` to the public key in repository variable `PSD_PLAN_RECIPIENT_PRODUCTION`, and uploaded only as `tfplan.age` in artifact `tfplan-stateful` with one-day retention. The apply job opens it with the `production` environment secret `PSD_PLAN_KEY`, passed to age on stdin, and runs `terraform apply` on that file.
- **Apply job:** `needs: plan`, runs only when the plan reported changes, and waits on `environment: production`. The environment must allow deployments from `main` only, or a branch could name it and reach the apply role.

Caveat: the artifact and logs are public, because the repository is public. Tenant values are masked only as far as the masking script can see them, and plan output that contains an AWS-assigned identifier (pool id, client id, ARN) does print. The encryption is what protects the plan itself.

## Wiring and first apply

Repository secrets: `AWS_TERRAFORM_PLAN_ROLE_ARN` (`plan_role_arn` output), `AWS_TERRAFORM_APPLY_ROLE_ARN` (`apply_role_arn`), `TERRAFORM_STATEFUL_BACKEND_HCL`, and `TERRAFORM_STATEFUL_TFVARS`; repository variable `PSD_PLAN_RECIPIENT_PRODUCTION` and `production` environment secret `PSD_PLAN_KEY` (the plan's age key pair). Create the `production` environment with a required reviewer and deployment branches limited to `main`. The first apply needs no code change: run the workflow from `main` with **Run workflow**. The full procedure is in [infra/terraform/state-bootstrap/README.md](../../infra/terraform/state-bootstrap/README.md).

## Change navigation

- **Where to start:** the trust policy and subject in `roles.tf`, the state write deny in `state.tf`, the grant lists in `permissions.tf`, the ceiling in `boundary.tf`, and the job graph in `.github/workflows/terraform.yml`.
- **Invariants to keep:** plan trusts only `main`; apply trusts only `production`; only apply and break-glass write state; the boundary still covers both CI roles and the state key; the workflow never prints values; the saved plan is encrypted before upload.
- **Growing the stateful root:** when the migration imports more resources into `infra/terraform/stateful`, `permissions.tf` grows in the same pull request, and the `psd-eoc-*` name or tag scopes must still cover them.
- **Focused checks:** `bun run verify:terraform` (runs `init -backend=false`, `fmt`, `validate` and `terraform test` for both roots with mocked providers; the bootstrap runs are listed in [verification and testing](../testing/verification-and-testing.md#repository-level-contracts)). Test runs in `infra/terraform/state-bootstrap/tests/bootstrap.tftest.hcl`: `apply_role_trusts_only_the_production_environment`, `plan_role_trusts_main_only`, `both_roles_carry_the_boundary_and_short_sessions`, `plan_role_only_reads`, `boundary_denies_what_no_ci_role_may_do`, `apply_role_may_create_only_the_cognito_email_service_role`, `state_bucket_is_versioned_encrypted_private_and_retained`, and `only_ci_apply_and_break_glass_write_state`.
- **Scope boundary:** agents never run `apply`, `import`, or `terraform init` against a real backend, and never apply `state-bootstrap` (AGENTS.md, "Production"). No unit test exercises the workflow's job logic or the two helper scripts. Its guards are actionlint, which the CI `workflows` job runs when workflow files change, and the `forbids workflows that deploy the CDK stack or its images` test in `scripts/verify-documentation.test.ts`, which the file must pass.
- **Watch out:** `ci.yml`'s `changes` filter lists `.github/*` as non-code, so a pull request that touches only `.github/workflows/terraform.yml` or `.github/scripts/terraform-*.sh` skips the browser and mobile jobs. The `gate` job has no classifier condition, so `bun run check` (which includes `verify:terraform`) still runs on every pull request. That gate does not execute the helper scripts, though, so a change to `terraform-tenant.sh` or `terraform-plan-summary.sh` is checked only by running the script's logic by hand, for example against synthetic values in a scratch directory.
- **Expensive or conditional:** a real `plan` or `apply` needs AWS credentials, GitHub secrets and the `production` environment, so it is never a local validation step.
