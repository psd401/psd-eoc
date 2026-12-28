---
type: Application
title: Mobile app (Expo, iOS and Android)
description: The packages/mobile native client, covering Expo Router structure, OIDC and secure-session handling, partner agency sign-in with an optional device passkey and its enrollment offer, the start/activation flow, event room sync, header and photos, fail-closed push registration, the deliberate store-identity literals, and the dual-platform e2e and release rules.
tags: [mobile, expo, ios, android, push, oidc, e2e]
openwiki:
  roles: [integration, architecture]
  change_kinds: [mobile, push, auth, release, partner-access]
  source_paths:
    - packages/mobile/app.config.ts
    - packages/mobile/src/lib/auth/partner-session.ts
    - packages/mobile/e2e/partner-run.ts
    - packages/mobile/app.json
    - packages/mobile/eas.json
    - packages/mobile/src/app
    - packages/mobile/src/lib/auth
    - packages/mobile/src/lib/api
    - packages/mobile/src/lib/push
    - packages/mobile/src/lib/start
    - packages/mobile/src/features/event-room
    - packages/mobile/src/features/sms-consent
    - packages/mobile/e2e/run.ts
    - packages/mobile/e2e/harness.ts
    - packages/mobile/e2e/harness.test.ts
    - packages/mobile/e2e/flows
    - packages/mobile/package.json
    - packages/mobile/scripts/distribution-config.test.ts
    - docs/INTEGRATIONS.md
    - .claude/rules/mobile.md
  symbols: [AuthController, EventRoomSyncController, EventRoomTitle, registration-controller, response-controller, start-mutation-coordinator, beginPartnerSignIn, completePartnerSignIn, isPartnerSession, signInPartnerWithPasskey, enrollPartnerPasskey, partnerPasskeyOfferFrom, nativePasskeyPort, withPartnerPasskeyAssociation]
  test_paths:
    - packages/mobile/native-tests
    - packages/mobile/native-tests/event-room-screen.native.tsx
    - packages/mobile/src/lib/auth/partner-session.test.ts
    - packages/mobile/src/lib/auth/partner-passkey-client.test.ts
    - packages/mobile/src/lib/auth/auth-api-client.test.ts
    - packages/mobile/scripts/distribution-config.test.ts
    - packages/mobile/src/lib/auth/auth-controller.test.ts
    - packages/mobile/src/features/event-room/sync-controller.test.ts
    - packages/mobile/src/lib/push/registration-controller.test.ts
    - packages/mobile/e2e/harness.test.ts
  invariants:
    - iOS and Android ship the same version; behavior, copy and flow changes land and are verified on both with bun packages/mobile/e2e/run.ts ios and android.
    - The bundle identifier, the Android package and the keychain service names are deliberate store-identity literals; the set must not grow.
    - Push registration is off unless EXPO_PUBLIC_PSD_EOC_PUSH_REGISTRATION_ENABLED is exactly "true"; there is deliberately no server-side per-build allowlist.
    - Mobile never forks business rules or performs real actions offline.
    - Sign-out requires successful server revocation and push cleanup before local SecureStore state is cleared.
    - A partner passkey is asked of the device first and is never a wider way in; every way it does not happen ends at the emailed code.
    - The event room header clamps long response and threat text visually only; its accessibility label always carries the full response, threat and facility text, and the Maestro flows assert that label.
  validation_commands:
    - bun run --cwd packages/mobile typecheck
    - bun test packages/mobile/src
verified:
  - by: openwiki/0.9.0
    at: 2026-12-28T08:06:27.130Z
sources:
  - id: openwiki-source-312c98635de59af0c05a08b2
    resource: repo://.claude/rules/mobile.md
  - id: openwiki-source-6921d21611a7f6a1aa67424f
    resource: repo://.github/workflows/mobile-e2e.yml
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-a44d362c55971b591e98557a
    resource: repo://docs/INTEGRATIONS.md
  - id: openwiki-source-8d0e1a363ac60bb26039d0ee
    resource: repo://packages/mobile/app.config.ts
  - id: openwiki-source-3a37ee42a6b78d0583060478
    resource: repo://packages/mobile/app.json
  - id: openwiki-source-f6a3c34314051d9ba615365f
    resource: repo://packages/mobile/e2e/flows/event-room-lifecycle.yaml
  - id: openwiki-source-ddeec6f1a8d352f845578aa2
    resource: repo://packages/mobile/e2e/flows/start-drill.yaml
  - id: openwiki-source-aaa07af09358a7f2994c8738
    resource: repo://packages/mobile/e2e/harness.test.ts
  - id: openwiki-source-9a6cbbf175d02291d3123cd3
    resource: repo://packages/mobile/e2e/harness.ts
  - id: openwiki-source-8bab1639c87573c5f4d77225
    resource: repo://packages/mobile/e2e/partner-run.ts
  - id: openwiki-source-12897ec145a35af76231b95b
    resource: repo://packages/mobile/e2e/run.ts
  - id: openwiki-source-988bb12a5fc4a4e0edf6454b
    resource: repo://packages/mobile/eas.json
  - id: openwiki-source-37b91aea9de43fbef05006c8
    resource: repo://packages/mobile/package.json
  - id: openwiki-source-e513627cf3c906338b7b29ae
    resource: repo://packages/mobile/scripts/check-expo-compatibility.ts
  - id: openwiki-source-01b7357ec5cead40bc261212
    resource: repo://packages/mobile/scripts/distribution-config.test.ts
  - id: openwiki-source-1c65c1958ef91c7ed6f9fa4d
    resource: repo://packages/mobile/src/components/partner-passkey-offer.tsx
  - id: openwiki-source-1b1cf370cfebe3611c494931
    resource: repo://packages/mobile/src/components/start/screen-reader-flow.test.tsx
  - id: openwiki-source-7dccb8b07fb6286257bc7d6b
    resource: repo://packages/mobile/src/features/event-room/api.ts
  - id: openwiki-source-44883c43ea52924901f4405c
    resource: repo://packages/mobile/src/features/event-room/event-room-screen.tsx
  - id: openwiki-source-5a11adf8daa3e4e6828abcd2
    resource: repo://packages/mobile/src/features/event-room/model.ts
  - id: openwiki-source-d16a83998e2636b6ef594d41
    resource: repo://packages/mobile/src/features/event-room/sync-controller.test.ts
  - id: openwiki-source-88d0adbf1ab8a8ef25a2480b
    resource: repo://packages/mobile/src/features/event-room/sync-controller.ts
  - id: openwiki-source-c3668986905eea7d19508280
    resource: repo://packages/mobile/src/lib/auth/auth-api-client.ts
  - id: openwiki-source-27c1b3162b82199c13896092
    resource: repo://packages/mobile/src/lib/auth/auth-controller.test.ts
  - id: openwiki-source-214690636854e4c73c1a1637
    resource: repo://packages/mobile/src/lib/auth/auth-controller.ts
  - id: openwiki-source-13fae8648dc1ee348704a2d7
    resource: repo://packages/mobile/src/lib/auth/native-passkey-port.ts
  - id: openwiki-source-a6f8f62179be18c5f893adbb
    resource: repo://packages/mobile/src/lib/auth/partner-passkey-client.ts
  - id: openwiki-source-96821f17014310cd12ed86f3
    resource: repo://packages/mobile/src/lib/auth/partner-session.ts
  - id: openwiki-source-31adcaa7f80e60a826a4d0d5
    resource: repo://packages/mobile/src/lib/auth/secure-pending-oidc-flow.ts
  - id: openwiki-source-68da8bc79131b30e29c55a73
    resource: repo://packages/mobile/src/lib/auth/secure-session-store.ts
  - id: openwiki-source-11ab0395ef62a72694d175c7
    resource: repo://packages/mobile/src/lib/auth/synthetic-simulator-authenticator.test.ts
  - id: openwiki-source-40ec1d0c4cc67be5ab49e79b
    resource: repo://packages/mobile/src/lib/auth/synthetic-simulator-authenticator.ts
  - id: openwiki-source-18169a465b82c4e250bbcb3a
    resource: repo://packages/mobile/src/lib/push/expo-auto-registration.ts
  - id: openwiki-source-886b120e68f0252d2751bcb1
    resource: repo://packages/mobile/src/lib/push/expo-token.ts
  - id: openwiki-source-75d1b657491e0d1b3184b763
    resource: repo://packages/mobile/src/lib/push/lifecycle.tsx
  - id: openwiki-source-8b5d552d03b7780903f9029a
    resource: repo://packages/mobile/src/lib/push/native-port.ts
  - id: openwiki-source-653ca827b21dded24d9ac9e4
    resource: repo://packages/mobile/src/lib/push/registration-controller.ts
  - id: openwiki-source-9dbf4e280d984dfbf470a26f
    resource: repo://packages/mobile/src/lib/push/response-controller.ts
  - id: openwiki-source-693c07c5fa739801f1277ae1
    resource: repo://packages/mobile/src/lib/start/start-mutation-store.ts
  - id: openwiki-source-d8420719e1bb97bcf4e4d9e7
    resource: repo://packages/server/lib/auth/sessions.test.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-28T08:06:27.130Z" }
---

# Mobile app (`packages/mobile`)

One Expo SDK 57 managed app for both stores (README: `packages/mobile/README.md`). It owns presentation, local session handling, and calls to canonical server APIs; domain types come from `@psd-eoc/contracts` and the server stays the only authority ([overview](../architecture/overview.md)).

## Structure

| Area | Where | Notes |
| --- | --- | --- |
| Navigation | `src/app` (Expo Router): `(auth)/sign-in`, `(auth)/unlock`, `auth/callback`, `(app)/events/*`, `(app)/text-alerts`, `start`, `preview/real`, `preview/drill` | Real and drill previews are separate routes so classification never blurs. |
| Auth | `src/lib/auth` (`AuthController`, `oidc-client`, `secure-session-store`, `local-authenticator`, `pending-oidc-flow`) | Server-driven native OIDC (`/api/auth/mobile/oidc/start` and `/exchange`, see [identity](../domain/identity-and-access.md)), authorization-code + PKCE via the `psdeoc` scheme. Session in SecureStore with device authentication (Face ID/passcode via OS; no custom PIN). Sign-out is online-only. Partner agency responders sign in with an emailed code through `/api/auth/mobile/partner/{start,verify}` ([partner agency sign-in](#partner-agency-sign-in)). |
| API | `src/lib/api` | `authenticated-request`, `forward-compatible-parse`, `client-diagnostics` (reports to `POST /api/diagnostics`; shipped connected from 1.0.10 per the readiness register). |
| Start flow | `src/lib/start`, `src/components/start` | Preview binding (`activation-preview-binding`), mutation coordinator/store, navigation and hardware-back guards that protect an in-flight activation. Calls `/api/mobile/start/{facilities,threats,preview,activate}` ([lifecycle](../domain/event-lifecycle-and-activation.md)). |
| Event room | `src/features/event-room` (`EventRoomSyncController`, `api.ts`, `model.ts`, `native-photo.ts`, `photo-draft.ts`, `event-room-screen.tsx`) | Polls the event-room sync route (`/events/{eventId}/api` with an opaque cursor), posts journal entries and photos (EXIF stripping is server-side; see [media](../domain/media-records-and-audit.md)). The header is described in [event room title](#event-room-title). |
| SMS consent | `src/features/sms-consent`, `src/app/(app)/text-alerts.tsx` | Calls `/api/sms-consent*`; the consent rules and disclosure are owned by [staff SMS consent](../domain/sms-consent.md), delivery by [notifications](../domain/notification-pipeline.md). |
| Push | `src/lib/push`, `src/notifications/alert-channel.ts` | See below. |
| Release diagnostics | `src/lib/release/update-diagnostic.ts`, `src/app/release-diagnostic.tsx` | Builds ship embedded-only: `app.json` sets `updates.enabled` to `false` with `useEmbeddedUpdate` `true`. The readiness status of EAS Update is recorded in the [readiness register](../../docs/INTEGRATIONS.md#eas-update), not here. |

## Session and sign-out

- **Secure storage.** `secure-session-store.ts` keeps three SecureStore items under fixed keychain services: an enrollment marker, the session vault (refresh bearer, pending refresh key and the session record), and a device installation identifier. The vault is written `WHEN_PASSCODE_SET_THIS_DEVICE_ONLY` and every read is gated by an explicit local-authentication success, so the OS passcode fallback remains available on iOS.
- **Lock and unlock.** Bootstrap reads only the marker, so a restored device starts `locked` with no bearer in memory. `foreground` runs one device-authentication prompt and then a refresh before the protected shell opens.
- **Local expiry.** A session is locally usable only until the earlier of its own expiry and its authorization grace deadline. A timer re-checks that deadline and clears credentials when it passes. A partner session ends at its own one-day deadline, not at the admission's ([`auth-controller.test.ts`](../../packages/mobile/src/lib/auth/auth-controller.test.ts)).
- **Sign-out is a fence.** `signOut` first moves the controller to `locked` with the message "Confirming server sign-out and push cleanup." and invalidates in-flight refreshes and feature requests. It then calls the server revocation with a single idempotency key. Only after that call succeeds does it clear the SecureStore vault and move to `signed-out`. If revocation fails, the previous unlocked state is restored only when the session is still locally usable and no refresh was in flight; otherwise the app stays `locked` and requires a fresh device-authenticated refresh. Storage clearing that itself fails leaves the app `blocked`, not signed out.
- **Server half of sign-out.** The server revocation appends push-token unregistration facts in the same transaction as the session revocation, as `packages/server/lib/auth/sessions.test.ts` pins. The app therefore never clears local credentials while a live push endpoint could still be attributed to the device.

## Push registration (fail-closed)

- Build opt-in switch `EXPO_PUBLIC_PSD_EOC_PUSH_REGISTRATION_ENABLED`; `eas.json` forces `false` for `development` and `preview`, `true` only in `production`. Missing/malformed value = off: no permission prompt, no provider contact, and server endpoints are removed when authenticated.
- `parsePushRegistrationConfiguration` enables registration only when the flag is exactly `"true"` **and** the EAS project ID and the build identity agree on that project. Any other value, including `"TRUE"`, yields a disabled configuration with no project ID and no build identity.
- Production also needs the `GOOGLE_SERVICES_JSON` EAS file variable (read by `app.config.ts`); never commit it. When push is enabled on an EAS Android build without that variable, config evaluation fails; on iOS the credential is not required, so the iOS build is not coupled to FCM.
- On launch the app writes Expo's persisted auto-registration state to `{ isEnabled: false }` and avoids the `expo-notifications` barrel (Expo 57 evaluates auto-registration at import). The controller always runs this preparation before it checks opt-in, so disabled builds stay fail-closed.
- The token flow (`expo-token.ts`, `registration-controller.ts`) runs only after opt-in, authenticated-online, permission and native-identity gates. The Expo token exchange is one POST to Expo's `getExpoPushToken` endpoint with a 15-second timeout (`EXPO_PUSH_TOKEN_TIMEOUT_MS`); provider responses are never reflected in errors. The app then calls the server's `POST /api/devices/push-token` with an idempotency key, which stores the native and Expo pair in one transaction. Unregistration uses `POST /api/devices/push-token/unregister`.
- Registration is driven from the authenticated session. `lifecycle.tsx` reconciles only in the `online` phase; in `offline-cached` it suspends the session but keeps denied instructions and cleanup uncertainty visible, and in any other phase it clears the session.
- Failure handling is staged. Errors name which step failed: assembling the registration (only the offending field names are repeated, never values), the service-environment query, the Expo token request, or the server. A transient failure schedules automatic retries at 5 s, 15 s, 30 s, 1 min, 2 min and 5 min; after the last one the device shows the Retry action instead, so a device that cannot reach Expo at all stops asking after about nine minutes.
- The app submits its build identity (platform, app ID, version, build number, EAS project UUID, update mode) and the server records it per registration (`devicePushTokenRegistrations`; rotation on a changed build in `lib/capabilities/devices.ts`). The per-build allowlist that `packages/mobile/README.md` still describes was removed (commit `e418b42`; `docs/CONFIGURATION.md` states it is deliberately absent), so do not reintroduce a per-release manual step. Activation is described in `docs/CONFIGURATION.md#expo-push-activation-boundary`. Expo vs direct APNs/FCM is chosen server-side per platform ([channel workers](channel-workers.md)); no mobile change is needed to cut over.
- Notification taps (running/background/terminated) are de-duplicated and routed only by canonical event ID (`response-controller.ts`). A tap is remembered by its notification identifier (the last 100 are kept), queued (up to 100), and navigated only when the route is ready and the protected shell is available after device authentication. A navigation that synchronously closes the protected stack keeps the route queued for unlock to replay. Foreground display needs matching real/drill markers. Android channel `eoc-alerts`; iOS time-sensitive entitlement. Disabled permission/channel appends unregistration truth.

## Partner agency sign-in

Invited partner agency responders (non-district first responders, issue #598) sign in inside the app, from a "Partner agency sign-in" disclosure below the Google button on `src/app/(auth)/sign-in.tsx`. The server rules are in [partner web sign-in](../domain/partner-sign-in.md#native-app-sign-in-issue-598); this section covers what the app holds and how it behaves.

```mermaid
sequenceDiagram
  participant S as Sign-in screen
  participant P as AuthProvider
  participant Pk as POST /api/auth/mobile/partner/passkey
  participant Start as POST /api/auth/mobile/partner/start
  participant Verify as POST /api/auth/mobile/partner/verify
  S->>P: beginPartnerSignIn(email)
  P->>Pk: sign-in-start, only when the device supports a passkey
  alt the pool offers a passkey for this address
    Pk-->>P: method passkey, flow token, options
    P->>Pk: sign-in-finish with the device assertion
    Pk-->>P: session and bearer
    P-->>S: signed in
  else anything else, including a dismissed sheet
    P->>Start: email, platform, installationId
    Start-->>P: sealed flowToken, expiresAt
    S->>P: completePartnerSignIn(code)
    P->>Verify: flowToken, code
    Verify-->>P: session and bearer
    P-->>S: signed in, flow token cleared
  end
```

Caption: the passkey is tried first and the emailed code is the fallback (see [native passkey sign-in](../domain/partner-sign-in.md#native-passkey-sign-in-and-enrollment-issue-647)). The flow token lives only in `AuthProvider`'s ref (`partnerFlowRef`) and is never persisted. The screen returns to its first step after success, after "Use a different address", and after sign-out (`resetPartnerSignIn`). A refused code throws and leaves the flow in place so the partner can retype it.

- **Session identity.** `isPartnerSession` (`src/lib/auth/partner-session.ts`) reads the `partner` role the server issued in the stored session, not the sign-in surface, so a partner restored from SecureStore on the next launch is still a partner. The home header then reads "PARTNER AGENCY OPERATIONS" (`src/app/index.tsx`). The app only hides controls; the server still refuses every capability outside the partner allowlist.
- **Session deadline.** A partner session's cached authorization ends at its own one-day deadline, not at the admission's, as `auth-controller.test.ts` pins (`a partner session ends at its own one-day expiry`).
- **Contract compatibility.** Native partner sign-in adds endpoints and never adds fields to an existing response; `packages/contracts/src/mobile-partner-compatibility.test.ts` holds installed builds to that.
- **Device passkey first.** `signInPartnerWithPasskey` (`src/lib/auth/partner-passkey-client.ts`) asks the platform authenticator before the server, through `nativePasskeyPort` (`src/lib/auth/native-passkey-port.ts`). That port loads `react-native-passkeys` optionally, so a build or device without it simply reports no passkey support and never calls the server. Every outcome other than a refused assertion ends at the emailed code. The one error raised to the partner is the server refusing an assertion the authenticator did produce.
- **Enrollment offer.** After a code sign-in that took effect on a passkey-capable device, `partner-passkey-offer.tsx` offers to add a passkey. `partnerPasskeyOfferFrom` makes the offer only then, and the hand-off token stays in `AuthProvider` memory. Accepting runs `enrollPartnerPasskey`: `register-start`, the platform create, then `register-finish`. Declining enrolls nothing. The server side is described in [native passkey sign-in](../domain/partner-sign-in.md#native-passkey-sign-in-and-enrollment-issue-647).
- **Association declared at build time.** `app.config.ts` (`withPartnerPasskeyAssociation`) adds a `webcredentials:<host>` associated domain on iOS and an Android asset statement that points at the deployment's `assetlinks.json`. Both derive from `EXPO_PUBLIC_PSD_EOC_API_BASE_URL`, so the app names the same hostname the server derives its relying-party id from. A build pointed at a non-HTTPS or loopback host declares neither. The documents themselves are served by the deployment ([configuration and readiness](../operations/configuration-and-readiness.md#mobile-app-association-documents)).
- **Synthetic stand-in.** `src/lib/auth/synthetic-simulator-authenticator.ts` stands in for this journey only on loopback, and never for a release build (its own tests pin both).

## Event room title

The event room header is the exported `EventRoomTitle` component in `src/features/event-room/event-room-screen.tsx`, rendered by `AuthenticatedEventRoomScreen`. It shows the response name, a `Threat:` line and the facility line above the classification banner and timeline. Its purpose is to keep the conversation on screen: a long "Other" response or threat detail once pushed the timeline into a sliver, cutting off the first update card and drawing the empty state over the participant chips.

- **Clamp.** The response name uses `numberOfLines` 2 and the threat line 1 unless expanded. The header therefore has a bounded height.
- **Toggle.** A "Show full details" / "Hide full details" button (`accessibilityState.expanded`, 44pt minimum height, primary text color for every theme) appears only when the response exceeds `TITLE_CLAMP_CHARACTERS` (44) or `Threat: <threat>` exceeds `THREAT_CLAMP_CHARACTERS` (36). Short labels render exactly as before.
- **Keyboard.** While the keyboard is open, the threat and facility lines and the toggle are hidden, so the composer stays visible.
- **Accessibility.** The header container's label (`<response>. Threat: <threat>. <facility name>, <code>.`) is unchanged and always carries the full text, so the clamp is visual only. The Maestro flows `e2e/flows/event-room-lifecycle.yaml` and `push-opened-event-room.yaml` assert that combined label string; changing the header copy or label requires updating them.
- **Timeline clipping.** `timelineRegion` sets `overflow: 'hidden'`, so a short timeline region cannot paint its empty state or cards over the header.

Invariant to keep: the clamp lengths are heuristics for a narrow phone, not a measured layout. If the label composition changes, update both the constants and the native test.

Change navigation: the clamp is a presentation concern only. Server data, the journal projection ([event room and journal](../domain/event-lifecycle-and-activation.md#event-room-and-journal)) and the sync cursor are unchanged by it. Narrow check: `bun run --cwd packages/mobile test:native -- --testPathPattern event-room-screen`. Because the change is platform-neutral, verify both iOS and Android e2e per the rule in [change guidance](#change-guidance) when the header copy or flow changes.

## Event room sync and timeline

- **Sync.** `EventRoomSyncController` drains full history serially from the first cursor, then polls. Refresh coalesces with an in-flight poll. Going to the background calls `pause()`, which aborts the request, cancels the timer and drops pending announcements. A closed event stops polling, because its timeline is final.
- **Announcements.** Timeline updates are coalesced into one concise screen-reader announcement per burst, and a poll never moves the reader away from the live edge.
- **Accessibility expectation.** The activation flow, the event timeline and the all-clear are required to be keyboard- and screen-reader-operable in the same change that builds or alters them. The current tests exercise this through `src/components/start/screen-reader-flow.test.tsx`, the event-room native test and the Maestro lifecycle flow.

## Platform parity

iOS and Android are one release. The same version ships to both stores, and any behavior, copy or flow change lands for both platforms and is verified on both (`.claude/rules/mobile.md` and `AGENTS.md`). Running one platform's e2e and calling the change done is the drift this rule exists to stop. Platform-conditional code needs a stated reason in the PR body; keyboard insets and system fonts qualify, product behavior does not.

The verification for any behavior, copy or flow change is `bun packages/mobile/e2e/run.ts ios` and `bun packages/mobile/e2e/run.ts android`, both run by the [Verification](#verification) section's dual-platform e2e and by CI.

## Store identity literals

The mobile bundle identifier, the Android package and the keychain service names are deliberate literals, not configuration to copy into another deployment. They are the only exception to the tenant-configuration rule in `AGENTS.md`, and that exception must not grow: no new bundle identifier, package or keychain service literal may be added.

- The iOS bundle identifier and the Android package are both `net.psd401.eoc` in `packages/mobile/app.json`. The App Store Connect app ID and the EAS project ID are also literal in `eas.json` and `app.json`.
- The SecureStore keychain services in source are `net.psd401.eoc.auth-marker`, `net.psd401.eoc.auth-vault` and `net.psd401.eoc.installation` (`src/lib/auth/secure-session-store.ts`), `net.psd401.eoc.pending-oidc` (`src/lib/auth/secure-pending-oidc-flow.ts`) and `net.psd401.eoc.start-mutation` (`src/lib/start/start-mutation-store.ts`). Renaming the two session services (`auth-marker`, `auth-vault`) signs out every installed device, because the stored session cannot be found under the new name. The other services hold transient flow or recovery state and are equally fixed; a rename orphans whatever they hold.
- `AGENTS.md` lists these as the deliberate exceptions to its tenant-configuration rule and says not to add to that set. They are not a pattern to copy: a new deployment or fork that needs its own store identity should treat that as a separate, deliberate decision, never as a template from this app.

## Distribution profiles and store state

Store and release state is owned by the [operational readiness register](../../docs/INTEGRATIONS.md) and nowhere else. This page describes the configuration that produces builds and submissions; it does not restate which build is in which store. The procedures are in `docs/runbooks/release.md`, `docs/runbooks/appstore-setup.md` and `docs/runbooks/app-store-review.md`.

- **Build profiles.** `eas.json` uses remote app-version and commit sourcing and requires a commit. `development` and `preview` are internal distribution builds with push registration forced off. `production` is store distribution with `autoIncrement` build numbers and push registration forced on. The Expo SDK 57 dependency set is pinned to one compatibility patch set in `package.json` (currently `expo` `~57.0.33`, with `react-native` `0.86.3` and `react` `19.2.3`). `scripts/distribution-config.test.ts` asserts that pinned set, and `expo:check` (`scripts/check-expo-compatibility.ts`) fails only on a major or minor mismatch with the SDK; a newer patch release is reported but does not block.
- **Submit profiles.** The `internal` Android submit targets the Play internal track with `releaseStatus` `completed` and changes not sent for review. The `production` Android submit targets the alpha track as a `draft` with changes not sent for review, so a closed-test release is staged but never released by the profile. The `production` iOS submit is routed by the App Store Connect app identifier in `eas.json`; that identifier is routing configuration only and is not an approval.
- **Remote-update policy.** `package.json` records `psdEocReleasePolicy`: remote updates are disabled in the current runtime, any future remote update must be code-signed, re-enabling them requires a new app version and a store build, and store submission requires human approval. All current-runtime changes, push, auth, native, runtime, persistent-data-shape, start-event, human-only-action, real-drill-classification and live-provider-gate changes are listed as store-build-required change kinds, and safety-path changes also require a new app version.
- **No automated submission or update.** `eas.json` has no `autoSubmit` or `groups` keys. The distribution-config test scans every package script and the `.github/workflows` and `.eas/workflows` files for `eas submit`, `eas update`, `--auto-submit` and submit job steps, and fails if any appears. Submission is a human-run step.
- **Permission surface.** `app.json` lists Android permissions the build must block, including background and foreground-service location, activity recognition, audio recording, overlay, and external-storage read and write. Adding a permission there is a store-facing change, not an incidental one.

## Verification

- Bun unit tests colocated in `src`; native Jest tests in `native-tests/*.native.tsx` (run through `bun scripts/test-mobile-native.ts` at the repo root and in the full gate; see [verification](../testing/verification-and-testing.md)).
- Native event room tests: `native-tests/event-room-screen.native.tsx` covers the title clamp, toggle, full accessibility label and the no-toggle short case (`mobile event-room title`). The clamp test was verified to fail when `numberOfLines` is removed.
- Config guards: `native-config:check` (event-room and push native config), `expo:check` (Expo SDK drift; minor and major mismatches block), `react:check`.
- Test tooling versions (from `package.json`): native tests run on `jest` `29.7.0` with `jest-expo` `~57.0.6`, `@testing-library/react-native` `14.1.1` and `test-renderer` `1.3.3`. Versions are pinned in the manifest, so re-check them there rather than in prose when a bump lands.
- **Partner journey e2e** (conditional): `bun packages/mobile/e2e/partner-run.ts ios` or `android` drives the partner sign-in, passkey offer and decline, and join-and-post Maestro flows (`e2e/flows/partner-sign-in.yaml`, `partner-passkey-offer.yaml`, `partner-passkey-decline.yaml`, `partner-join-and-post.yaml`) against a loopback development server and a disposable database from `packages/server/e2e/mobile-partner-fixture.ts`. Its harness accepts only an `http` loopback API origin and the exact synthetic partner authenticator, and it refuses the in-process start and push fixtures. Run it only for changes to the partner screen, the partner endpoints, or the partner session.
- **Native tests for the partner screens:** `native-tests/partner-sign-in.native.tsx`, `native-tests/partner-passkey-offer.native.tsx` and `native-tests/partner-home.native.tsx`, run with `bun run --cwd packages/mobile test:native -- --testPathPattern partner`.
- **Dual-platform e2e** (Maestro, synthetic only): `bun packages/mobile/e2e/run.ts ios` and `... android`. `run.ts` sets the exact synthetic fixtures (`issue-21`, `issue-32`), `PSD_EOC_E2E_SYNTHETIC_ONLY=true` and `EXPO_PUBLIC_PSD_EOC_PUSH_REGISTRATION_ENABLED=false` itself, and `requireSyntheticMobileE2E` refuses to run unless they hold. It reads the application ID from `app.json`, writes a `classification=drill` safety context, builds and installs the development client on the simulator or emulator, starts Metro on port 8081, runs the start-drill, push-open and event-room lifecycle flows, and captures a final all-clear screenshot that must exist for the run to pass. On iOS, `PSD_EOC_MOBILE_E2E_SKIP_NATIVE_BUILD` is refused because the installed client must come from the same run; a mock push never gets a token. Run both platforms for any behavior, copy, or flow change (AGENTS.md rule). CI: `.github/workflows/mobile-e2e.yml` runs both. These are conditional/expensive checks.
- Release procedure: `docs/runbooks/release.md`, `appstore-setup.md`, `app-store-review.md`; install guides in `docs/guides/install-{ios,android}.md`. The bundle identifier and keychain service names are deliberate literals (renaming signs out installed devices).

## Dual-platform e2e harness

`e2e/run.ts` is the one entrypoint for the synthetic dual-platform run; `e2e/harness.ts` holds the guards it calls, and `e2e/harness.test.ts` pins them along with the Maestro flow set and the CI wiring.

```mermaid
flowchart TD
  A[run.ts ios or android] --> B[Set exact synthetic env and require it]
  B --> C[Read application ID from app.json]
  C --> D[Write drill safety context]
  D --> E[Select simulator or emulator]
  E --> F[expo prebuild and expo run, unless skip flag on Android]
  F --> G[Grant notifications and reverse port 8081]
  G --> H[Start Metro on localhost 8081 and wait for status]
  H --> I[Open dev client and run Maestro flows]
  I --> J{All-clear screenshot exists?}
  J -- yes --> K[Pass]
  J -- no --> L[Fail the run]
```

- **Identity from configuration.** `mobileE2EIdentity` derives the iOS bundle identifier or Android package, the Expo URL scheme and the development scheme `exp+<slug>` from `app.json`. The harness never hard-codes an application ID.
- **Synthetic gate.** `requireSyntheticMobileE2E` accepts only the exact fixture values and disabled push registration. `run.ts` builds its child environment before that check, so it cannot be inherited in a different shape.
- **Flow set.** The harness test enumerates exactly twelve Maestro flows. Each derives its application ID from `APP_ID`, or from `SYSTEM_APP_ID` for the iOS notification-centre flows, and each names `PSD_EOC_E2E_SYNTHETIC_ONLY`. A flow that hard-codes an application ID fails the test.
- **iOS specifics.** The simulator is `PSD_EOC_IOS_UDID` if set, otherwise a booted iPhone, otherwise the first available iPhone. The development-client URL is opened with at most three attempts, and each attempt is preceded by launching the installed app, so a timed-out SpringBoard dispatch is retried rather than silently accepted. The skip-native-build flag is refused on iOS because the installed client must come from the same run.
- **Android specifics.** The emulator is `ANDROID_SERIAL` if set, otherwise the first running emulator, and its AVD name is resolved for `expo run:android`. Notifications are granted and `localhost:8081` is reversed to the host. The runner starts `MainActivity` explicitly before handing it the Metro URL, and the second intent carries no `BROWSABLE` category.
- **Pass condition.** The run passes only if `<platform>-synthetic-all-clear.png` exists in the artifact directory. Artifacts default to `.verification/issue-32/mobile-<platform>`.
- **Partner journey.** `e2e/partner-run.ts` is separate. It is not part of the dual-platform run and is described under [Verification](#verification).

## Change guidance

- Distribution or release configuration changes (`eas.json`, `app.json` permissions, `package.json` `psdEocReleasePolicy`) must keep `scripts/distribution-config.test.ts` passing in the same change; that test is the place where these rules are stated as assertions. Do not add `eas submit`, `eas update` or `--auto-submit` to any script or workflow.
- New server-facing call: add the contract in `packages/contracts` first, parse with the shared schema (forward-compatible parsing for lists), then client in `src/lib/api` or a feature `api.ts`.
- Do not add platform-conditional behavior without a stated reason (keyboard insets/system fonts qualify); the path-scoped agent rule `.claude/rules/mobile.md` (committed, applies to `packages/mobile/**`) requires that reason in the PR body. Running one platform's e2e and calling it done is the drift it guards against, so verify both platforms.
- Accessibility for activation, timeline and all-clear is required in the same PR.
- Narrow checks: `bun run --cwd packages/mobile typecheck`, `bun test packages/mobile/src/<feature>`, and `bun run --cwd packages/mobile test:native -- --testPathPattern <name>` (for the event room header, `--testPathPattern event-room-screen`).
- Native passkey changes span this app, the server endpoint and the association documents. The platform authenticator is reached only through `native-passkey-port.ts`; keep the client's decisions in `partner-passkey-client.ts` testable without a device. Check the server contract with `bun test packages/contracts/src/mobile-partner-passkey.test.ts`, the Android and iOS ceremony origins with `bun test packages/server/lib/auth/partner-passkey.test.ts`, and the association documents with `bun test packages/server/lib/config/app-association.test.ts`. A change to the app's associated domain also needs `bun test packages/mobile/scripts/distribution-config.test.ts`.
- Do not change the bundle identifier, the Android package or the keychain service names to match a new deployment; that is a sign-out of every installed device, not a configuration change.
