# DailySpend

[Product requirements](prd.md) define the Android-first scope and phase gates.

## Phase 1

Start the Android app with `npm.cmd start -- --clear` after an SDK upgrade and open it in Expo Go for SDK 58 or a compatible development build. The app uses the Firebase client settings in `.env`. The Phase 0 command-line check is still available for the allowlisted Apps Script test endpoint.

The app offers email/password sign-in, open registration for the test project, password reset, email verification, and logout. Firebase Auth restores its session using AsyncStorage. AsyncStorage is unencrypted. Review session storage before production and use synthetic test accounts for this phase.

For device acceptance, verify that a signed-out launch opens login and a protected link cannot open tabs. Register a test account and check that the verification screen blocks tabs until the email link is confirmed. Check invalid login, password reset, session restoration after relaunch, all five tab controls, Android Back while the Add sheet is open, and logout cancel and confirm. Confirm Android Back cannot return to tabs after logout. Also check TalkBack focus and reduced motion on the dialog.

## Phase 0

The command-line check signs in to Firebase with a synthetic, email-verified test account, requests a fresh ID token, and calls the Apps Script `auth.check` endpoint. It checks the returned request ID and account UID, then signs out. The spike holds the Firebase session in memory. The endpoint validates identity through Firebase Identity Toolkit and allows only the configured test UID. Its only action returns that caller's UID. Spreadsheet access and sync are later phase deliverables. The project owner confirmed a successful live login and API authorization.

### Local checks

Run in this folder with Node.js 24 and npm.

```powershell
npm.cmd ci
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npx.cmd expo install --check
npx.cmd expo-doctor
npm.cmd run export:android
```

The tests mock the Apps Script and Firebase services. Android export checks the JavaScript bundle and Metro configuration. Device launch and live authorization require a compatible Android runtime and the cloud setup below.

### Live exit check

1. Use a Firebase Spark **test** project with email/password enabled. Create a synthetic account and verify its email. The diagnostics screen accepts the test password interactively.
2. In a test-only Apps Script project, copy `Code.gs`, `Auth.gs`, and the manifest from `backend/apps-script`. Set Script Properties `FIREBASE_API_KEY`, `FIREBASE_PROJECT_ID`, and `SPIKE_ALLOWED_UID` using the same Firebase project and test account. The script's API key must permit Identity Toolkit requests from Apps Script.
3. With owner authorization, deploy a test web app that executes as the owner and accepts requests from the mobile client. Keep financial data and spreadsheets out of this deployment.
4. Copy `.env.example` to `.env` and fill in the Firebase public client configuration and the Apps Script HTTPS `/exec` URL. Run `./scripts/check-live-auth.ps1` in PowerShell to exercise the login and authorization spike with a masked password prompt. A native build requires JDK 17 and the SDK platform and build tools selected by Expo.
5. If the test email is unverified, run `./scripts/check-live-auth.ps1 -SendVerification`, enter the test credentials at the prompts, and open the link Firebase sends. Then run the live check and confirm that the verified allowlisted account succeeds. Confirm that a wrong password or unverified account fails, and that a verified account outside the endpoint allowlist is denied. Record the outcomes without saving credentials or tokens.

The Android package ID is the PRD proposal and should be confirmed before release. The project uses Expo SDK 58 and NativeWind 4.2.7. The EAS preview profile is configured for APK output.

The dependency audit reports three high findings in the same Expo Router URL-decoding chain and seven moderate findings. Resolve the [URL-decoding advisory](https://github.com/advisories/GHSA-qr28-fpjm-wq7f) with a compatible Expo Router update and recheck the dependency audit before release. The lockfile applies the compatible PostCSS selector parser patch.

## OTA updates (EAS Update)

The app uses `expo-updates` with the `appVersion` runtime policy. Both profiles produce APKs for direct installation. Each checks its own channel on launch. Configure the `EXPO_PUBLIC_*` variables listed in `.env.example` in each EAS environment before building or publishing.

1. Build and install the preview APK once after adding OTA support or changing channels with `npx eas-cli build --profile preview --platform android`.
2. Publish compatible JS and asset changes with `npx eas-cli update --platform android --channel preview --environment preview --message "Deskripsi perubahan"`.
3. In the app, open **Pengaturan → Pembaruan Aplikasi → Periksa Pembaruan**, then **Pasang & Muat Ulang**. On launch, the app also checks for updates automatically.

For production, build and install the APK with `npx eas-cli build --profile production --platform android`. After testing on preview, publish the same revision with `npx eas-cli update --platform android --channel production --environment production --message "Deskripsi perubahan"`.

For native dependency, permission, or plugin changes, bump `version` in `app.config.ts` and rebuild each affected APK before publishing updates for the new runtime.

## Implementation sequence

Phase 1 adds the emerald and Plus Jakarta Sans design system, animated splash, Firebase session handling, login, registration, email verification and password reset, protected tabs, and the transaction sheet entry point. Its gate covers on-device auth and navigation.

Phases 2–4 add UID-scoped SQLite repositories, expense and category flows, limits and reports, then the persistent outbox and private Sheets replica. Domain calculations live outside screens. The sync phase tests idempotency, partial-write recovery, conflicts, account isolation and restore. Phases 5–7 follow the PRD for charts and hardening, Android release, and separately approved optional features.
