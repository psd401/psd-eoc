---
type: Domain Concept
title: Media, records exports, and the security audit chain
description: Untrusted photo upload and sanitization, short-lived private read and export grants, drill and event-summary records (CSV and PDF), and the hash-chained append-only security audit with anchors and verification.
tags: [media, records, exports, audit, hash-chain, s3, guardduty, append-only]
openwiki:
  roles: [domain, architecture]
  change_kinds: [media, exports, audit, security]
  source_paths:
    - packages/server/lib/media
    - packages/server/lib/capabilities/records.ts
    - packages/server/lib/capabilities/records
    - packages/server/lib/audit
    - packages/server/db/schema/audit.ts
    - packages/server/app/api/media
    - packages/server/app/(app)/records
  symbols: [sanitizeUploadedImage, sniffImageContentType, createMediaProcessingGate, MAX_MEDIA_OBJECT_BYTES, RECORDS_EXPORT_GRANT_SECONDS, createRecordsArtifactStore, SecurityAuditService, SecurityAuditChainVerifier, canonicalSecurityAuditJson, runSecurityAuditVerificationJob]
  test_paths:
    - packages/server/lib/media/image.test.ts
    - packages/server/lib/media/object-store.test.ts
    - packages/server/lib/media/processing-gate.test.ts
    - packages/server/lib/media/read-authorization.integration.test.ts
    - packages/server/lib/capabilities/records.test.ts
    - packages/server/lib/capabilities/records/pdf.test.ts
    - packages/server/lib/audit/hash-chain.test.ts
    - packages/server/lib/audit/service.test.ts
    - packages/server/lib/audit/checkpoint.integration.test.ts
  invariants:
    - Uploaded bytes are untrusted; type is decided by content sniffing and metadata (EXIF) is stripped before a photo is readable.
    - Read and export download grants are short-lived (5 minutes max) bearer URLs to private objects.
    - Security audit entries are hash-chained and append-only; corrections never rewrite history.
    - Exports carry no recipient contact data and are records evidence, not compliance determinations.
  validation_commands:
    - bun test packages/server/lib/media/image.test.ts
    - bun test packages/server/lib/audit/hash-chain.test.ts
verified:
  - by: openwiki/0.9.0
    at: 2026-12-28T08:06:27.130Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-8bf3337b37ad9a8cff2cd41b
    resource: repo://packages/contracts/src/audit.ts
  - id: openwiki-source-f3797d6b13bab046eabc34da
    resource: repo://packages/contracts/src/capability-catalog.ts
  - id: openwiki-source-b89ff625b1947e60851b9480
    resource: repo://packages/contracts/src/media.ts
  - id: openwiki-source-55c41761921534f88ad15cba
    resource: repo://packages/server/db/schema/audit.ts
  - id: openwiki-source-bffd53b0e880adcbfd574075
    resource: repo://packages/server/drizzle/migrations/0003_many_ezekiel_stane.sql
  - id: openwiki-source-9ea073853dfa1933311d36b5
    resource: repo://packages/server/lib/audit/canonical.ts
  - id: openwiki-source-02ca0c22afd636454eef646e
    resource: repo://packages/server/lib/audit/entry.ts
  - id: openwiki-source-4d9eee39f9a262adb628e770
    resource: repo://packages/server/lib/audit/service.ts
  - id: openwiki-source-f459b4672f9018ac93f68c0f
    resource: repo://packages/server/lib/audit/verification-job.ts
  - id: openwiki-source-0d93f5ea5723a3150bea9226
    resource: repo://packages/server/lib/audit/verification.ts
  - id: openwiki-source-e9ba3ba5d386919c0f0cf2bc
    resource: repo://packages/server/lib/capabilities/engine.ts
  - id: openwiki-source-2353c62e20458f3be7593d54
    resource: repo://packages/server/lib/capabilities/records/artifact-store.ts
  - id: openwiki-source-b91fd8b6efa833ba0caa5a8d
    resource: repo://packages/server/lib/capabilities/records/csv.ts
  - id: openwiki-source-76d5637ac71baa74e9410cb0
    resource: repo://packages/server/lib/capabilities/records/pdf.test.ts
  - id: openwiki-source-2275a1a611440000bedd6a74
    resource: repo://packages/server/lib/capabilities/records/pdf.ts
  - id: openwiki-source-e70c6ee7106a34203eb724cb
    resource: repo://packages/server/lib/media/capabilities.ts
  - id: openwiki-source-7b69b5020f3d9fca3c8aa47b
    resource: repo://packages/server/lib/media/image.ts
  - id: openwiki-source-0c121256f85ebd6a8f5c32ea
    resource: repo://packages/server/lib/media/model.ts
  - id: openwiki-source-aa0013b25d40eb67b6663ba7
    resource: repo://packages/server/lib/media/object-store.ts
  - id: openwiki-source-24028d4f9d1a5a13493dfc9b
    resource: repo://packages/server/lib/media/processing-gate.ts
  - id: openwiki-source-17dbf3f68e851763c4569b07
    resource: repo://packages/server/lib/media/repository.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-28T08:06:27.130Z" }
---

# Media, records exports, and the security audit chain

Three server subsystems that handle evidence. Each is reached only through capabilities ([engine](../architecture/capability-engine.md)); persistence is in the shared schema ([data model](data-model.md)).

Scope of the data: the repository holds no student data and no real contact data. Staff-facing records carry no rosters, schedules, locations, or guardian data, and every fixture (photos, recipients, export inputs) is synthetic. External data, including uploads, is untrusted: it is validated by its content and never by its file name or declared type, and EXIF and other metadata are stripped before any photo becomes readable.

## Event media (photos)

Capabilities: `create-media-upload-intent`, `complete-media-upload`, `get-media-read-grant`; HTTP: `app/api/media/upload-intents`, `.../[uploadIntentId]/complete`, `.../events/[eventId]/[mediaId]/read-grant`. Code: `packages/server/lib/media`.

```mermaid
sequenceDiagram
  participant C as Client
  participant E as Engine
  participant O as Object store
  participant I as Image sanitizer
  participant D as Database
  C->>E: create-media-upload-intent
  E->>D: budget check and intent row
  E-->>C: presigned PUT to quarantine key
  C->>O: PUT raw bytes
  C->>E: complete-media-upload
  E->>O: read exact object, verify length and SHA-256
  E->>I: sanitizeUploadedImage
  I-->>E: re-encoded bytes and digest
  E->>O: put sanitized object at ready key
  E->>D: completeUpload writes media record
```

Caption: the release-one photo path from upload intent to ready media record. The malware-scan tag is not on this path (see below).

Rule: uploads are untrusted input. Every accepted photo is judged by its bytes (magic-byte sniffing, exact length and SHA-256, decoder checks) and is re-encoded so that no uploaded metadata survives. Declared content types, file names, and client-supplied paths never establish trust.

1. **Intent and budget.** An upload intent is admitted against durable per-principal, per-event, and per-facility budgets (`repository.ts` `mediaUploadBudgetViolation`, with bounded statement and lock timeouts; limits in `model.ts`). The contract caps the declared size at 25 MiB and the declared content type is only a hint (`packages/contracts/src/media.ts`). The presigned upload grant is issued for up to `MEDIA_UPLOAD_GRANT_SECONDS` (10 minutes), capped by the intent's remaining life; the object-store layer accepts 5 minutes by default and at most 15 minutes (`object-store.ts`).
2. **Quarantine.** The client uploads into `quarantine/<event>/<intent>` (`quarantineStorageKey` in `model.ts`). Completion reads only the exact object the intent retained, checking the committed byte length and SHA-256 (`readVerifiedRawImage` in `capabilities.ts`). A length or digest mismatch is a terminal, user-facing rejection.
3. **Content sniffing.** `sniffImageContentType` in `image.ts` decides the type from magic bytes for JPEG, PNG, WebP, and HEIC. File extensions and the client's declaration are never authoritative; a declared type that differs from the sniffed type fails as `CONTENT_TYPE_MISMATCH`.
4. **Sanitization.** `sanitizeUploadedImage` (sharp) validates the envelope, inspects page and pixel bounds, applies orientation (`rotate()`), converts to sRGB, and re-encodes. Output is re-parsed and fully decoded again, and the container is inspected for residual metadata chunks. Re-encoding drops EXIF, GPS, XMP, ICC, and orientation metadata. HEIC input is accepted only when the native decoder is available, and it is re-encoded to JPEG. Limits: 40 M pixels, one page, a 10 s wall-clock budget shared across native calls, and a 25 MiB output bound. The result carries a `structuralContentDisarm` proof; this is structural evidence, not a malware verdict.
5. **Persist.** The sanitized bytes are written to `ready/<event>/<media>` after the stored length and digest are checked against the sanitizer output. `completeUpload` then writes the `media_records` row, which the journal photo entry references.
6. **Read.** `get-media-read-grant` re-runs facility and same-event visibility checks on every request and issues a private presigned GET for `MEDIA_READ_GRANT_SECONDS` (2 minutes). The object-store ceiling is 5 minutes, and responses are `private, no-store`.

### Malware-scan status is not a completion gate

The contract and database describe ready media as `malwareScan: 'clean'`, and the `media_records` table has a `malware_scan = 'clean'` check. The completion handler sets that value after sanitization; it does not wait for an external scan result. `complete-media-upload` has no call to `getMalwareScanStatus`, the object-store method that reads a GuardDuty-style scan tag and maps it to `clean`, `threats`, `pending`, or `failed`. The handler's comments record why: an asynchronous tag that was not yet present kept completion in a retry loop. Protection for the bytes therefore rests on size and digest checks, sniffing, and structural re-encoding. Treat any malware-scan claim about the photo path as unverified unless the completion path is changed to consult the scan tag again.

### Concurrency and admission

- `processing-gate.ts` `createMediaProcessingGate` admits at most 1 native processing operation per facility and 2 per process. The gate is acquired before the upload-intent row lock or any provider call, so saturated work releases its database transaction and fails with a retryable `MediaProcessingCapacityError`. Nothing queues in memory.
- `createMediaProviderGate` caps S3 and signing operations at 2 per process with the same fail-fast behavior (`MediaProviderCapacityError`).
- The durable budgets in the repository remain the cross-instance authority; the process gates only bound local CPU and provider use.

The mobile photo draft/upload path is described in the [mobile app](../integrations/mobile-app.md); the event room that shows photos is in [lifecycle](event-lifecycle-and-activation.md).

## Records and exports

`packages/server/lib/capabilities/records.ts` registers `list-drill-records`, `list-event-records`, `export-drill-records` (CSV, `records/csv.ts`) and `export-event-summary` (PDF, `records/pdf.ts`). The list capabilities return validated pages; the exports run through the same engine as every other capability and snapshot their source data inside the capability transaction.

- **Artifacts.** `records/artifact-store.ts` `createRecordsArtifactStore` stores each export at a content-addressed key, `ready/exports/<format>/<sha256>.<ext>`, using a conditional put (`IfNoneMatch: '*'`) and a SHA-256 checksum. On a precondition failure it reads the existing object and accepts it only if its length, content type, disposition, cache control, checksum, and metadata match the generated bytes. The store has no overwrite or delete method. Byte size is capped at `MAX_RECORDS_EXPORT_BYTES` (25 MiB) and row count at 100,000.
- **CSV.** `records/csv.ts` serializes drill rows with a fixed header and renders timestamps in `America/Los_Angeles`. Any cell whose text starts with `=`, `+`, `-`, or `@` (after optional whitespace or a byte-order mark) is prefixed with an apostrophe so spreadsheet software cannot evaluate it; line breaks are normalized to CRLF.
- **Grants.** The download URL is a presigned GET with `attachment` disposition, valid for `RECORDS_EXPORT_GRANT_SECONDS` (5 minutes by default; the configurable range is 1 to 15 minutes). The returned record carries the expiry time.
- **PDF.** `renderEventSummaryPdf` in `records/pdf.ts` takes a destination-free `EventSummarySnapshot` that the database layer has already assembled and authorized; the renderer itself performs no database, network, clock, or random calls. The font is `NotoSans-Regular.ttf` read at module load from an `assets/` directory beside `pdf.ts` (`bundledFontFilePath`), not through a bundler asset import, because bundler output layouts differed per layer. The module throws if the file is missing or if its SHA-256 differs from `FONT_SHA256`, and it builds the fontkit face used for glyph coverage. PDFKit is constructed with `NO_BUILT_IN_DEFAULT_FONT` so it never loads its built-in Helvetica metrics, which the bundled build did not include. Snapshot validation rejects any delivery channel whose state rows do not list each of the six `EVENT_SUMMARY_ATTEMPT_STATES` exactly once, and requires the state counts plus the no-attempt and no-evidence gaps to equal the planned endpoint count. Provider acceptance is rendered as distinct from delivery or human receipt. The summary includes journal provenance and photo checksum references. Recipient destinations are not serialized: the renderer never reads a recipient field, and the renderer test places a synthetic recipient address on a delivery channel and asserts it does not appear in the output.
- **Scope.** Exports are staff-facing and carry no recipient contact data. Browser download routes are `app/(app)/records/export/{drills,events/[id]}/route.ts`; the page is `app/(app)/records/page.tsx`. Agents are rate limited on export capabilities ([agent API](../integrations/agent-api-and-mcp.md)).

Production status, as recorded in `docs/INTEGRATIONS.md`: the PDF export failed in production from a missing bundled font asset and a default-font request; both fixes are deployed, but no successful production export is retained, so the fix is not yet proven. Unit tests cannot detect bundle-level missing files, PDF tests need Poppler `pdftotext` and skip when it is absent, and no build-output check exists.

## Security audit chain

- **Writes.** Facts (`lib/audit/model.ts`, `parseSecurityAuditFact`) are appended through a minimal `SecurityAuditWriter` seam (`writer.ts`) used by auth, capability, and admin call sites. `buildSecurityAuditEntry` (`entry.ts`) assigns the next sequence, copies the predecessor's hash into `previousHash`, and computes the entry hash. Persistence holds the shared audit advisory lock first.
- **Hashing.** Each `entryHash` is the SHA-256 of canonical JSON (`canonical.ts` `canonicalSecurityAuditJson`, keys sorted recursively) over every other field. This is byte-compatible with the earlier sign-in audit writer, so changing canonicalization breaks verification of existing rows.
- **Schema.** The contract (`packages/contracts/src/audit.ts`) bounds the category, outcome, principal, and target vocabulary and has no free-form metadata field. It requires denial categories to carry the `denied` outcome, successes to carry no reason code, and successful protected actions to carry human principals and confirmation provenance.
- **Database enforcement.** A `BEFORE INSERT` trigger on `security_audit_entries` takes the audit advisory lock and rejects any row that does not extend the durable anchor by exactly one sequence with the anchor's hash as `previous_hash`; a companion trigger writes the new anchor row. The `security_audit_chain_anchors` table rejects updates and deletes. Entries also carry a `BEFORE UPDATE` immutability guard, installed by the initial migration. Per-facility anchors live in `security_audit_facility_anchors` and are referenced by `security_audit_entries.facility_id`.
- **Verification.** `SecurityAuditChainVerifier` (`verification.ts`) is incremental: it walks ascending pages of 200 (`VERIFICATION_PAGE_SIZE` in `service.ts`), requires each sequence to be contiguous, recomputes each entry hash, checks predecessor linkage, and rejects duplicate IDs, hashes, or request IDs. `SecurityAuditService.verify` then compares the verified head with the persisted anchor. The result carries only `valid` plus a sequence number, never entry data.
- **Audited access.** `SecurityAuditService` (`service.ts`) authorizes `query-security-audit` and `verify-security-audit-chain` by actor kind, invocation source, and grant. Verification requires district scope. The non-human paths are the scheduled system actor (`security-audit-verifier`, `scheduled-job` source) and agents whose key grants include `verify-security-audit-chain`; humans need the admin role. Every denial, query, and verification writes one minimized `audit-query` fact before the result or 403 returns.
- **Scheduled run.** `verification-job.ts` `runConfiguredSecurityAuditVerificationJob` runs the district-wide verifier as the `security-audit-verifier` system actor from the `scheduled-job` source; a failed chain exits non-zero. `app/(admin)/audit/page.tsx` is the admin view.
- **Engine.** For mutations, the capability engine appends audit inside the same transaction as the domain write. Other outcomes, including replays, are appended when the catalog `auditPolicy` is `all-outcomes`. `human-only.ts` formats the rejection facts for the four protected actions ([engine](../architecture/capability-engine.md#human-only-actions-and-confirmation)).

## Change guidance

- Image limits or accepted types: change `image.ts`, `model.ts` if budgets move, and the contract `MediaContentTypeSchema` together; keep EXIF stripping, content sniffing, and the re-decode checks; tests in `image.test.ts`.
- Scan gating: if completion must wait for a malware verdict, reintroduce `getMalwareScanStatus` into `complete-media-upload` with an explicit retry state. Do not set `malwareScan: 'clean'` on a path that has not read a verdict.
- New export: add the capability in contracts first, register in `records.ts`, keep grants private and short-lived, keep artifacts content-addressed, add to the agent rate-limit costly list only if it renders or persists per call, and update the MCP README text if the TTL changes.
- Audit fact shape: update `model.ts` and the contracts `audit.ts` together; never alter canonical hashing for existing facts; add a hash-chain test.
- Narrow checks: `bun test packages/server/lib/media` and `bun test packages/server/lib/audit`; files named `*.integration.test.ts` need the synthetic database ([verification](../testing/verification-and-testing.md)). Production S3, GuardDuty, and PDF-bundle behavior is not testable offline.
