PRODUCT REQUIREMENTS DOCUMENT — DailySpend
Version: 1.0 | Status: Baseline development | Platform: Android first
Product: DailySpend — Personal Expense Tracker
Tagline: Track smarter. Spend better.
Product owner: Rony Kriswibowo, S.Kom., M.Kom.
1. Product vision
DailySpend membantu pengguna mencatat pengeluaran secara cepat, menetapkan batas pengeluaran setiap hari, serta memahami kebiasaan belanja melalui laporan harian, mingguan dan bulanan. Aplikasi harus menarik, ringan, aman, offline-first, dan tidak membutuhkan langganan server selama berada dalam kuota gratis layanan.
2. Scope and priorities
- P0 (MVP): autentikasi email/password, dashboard, CRUD pengeluaran, kategori, limit harian default dan per tanggal, rekap harian/mingguan/bulanan, SQLite, sinkronisasi aman, pengaturan, APK Android.
- P1: pemasukan, dompet/rekening, budget mingguan/bulanan independen, kalender, grafik kategori, notifikasi lokal, PIN/biometrik, dark mode, ekspor laporan.
- P2: target tabungan, Google Sign-In, PDF/XLSX, insight lanjutan, iOS.
- Non-goals: koneksi bank otomatis, pembayaran, investasi, pinjaman, sistem akuntansi bisnis, SMS OTP berbayar.
- Prioritas di atas adalah usulan urutan implementasi, bukan penghapusan fitur yang telah disepakati.
3. Technology stack
Layer	Technology
Mobile	React Native + Expo + TypeScript strict
Routing	Expo Router
Styling	NativeWind
State	Zustand
Authentication	Firebase Authentication (Spark, email/password)
Local database	expo-sqlite
Cloud storage data	Private Google Spreadsheet
Backend	Google Apps Script web app
Secure storage	expo-secure-store
App lock	expo-local-authentication
Motion	react-native-reanimated, gesture-handler, lottie-react-native
Feedback	react-native-toast-message, custom animated Modal
UI	@gorhom/bottom-sheet, lucide-react-native, expo-linear-gradient, expo-blur, expo-haptics
Charts	react-native-gifted-charts
Notifications	expo-notifications (local)
Build	Expo EAS Build / Android Gradle local


Use compatible stable versions for the selected Expo SDK; install native packages with npx expo install where supported. Do not assume all libraries work in Expo Go; use development builds when necessary. No paid dependency or billing upgrade without owner approval.
4. User journeys and navigation
Splash → session check → Login/Register/Forgot Password → email verification → main app. Returning users may unlock a valid local session with biometrics/PIN. First login, registration and password reset require internet. Offline access must never create an unauthenticated account.

Fixed bottom navigation: Home | Riwayat | Tambah (+) | Statistik | Pengaturan. Center action opens transaction bottom sheet. Respect safe areas, Android back button and keyboard. Auth screens must not appear in authenticated tab history.
5. Functional requirements
ID	Feature	Acceptance criteria
AUTH-01	Register/login	Valid email/password, verified account, clear error states; no plaintext password storage
AUTH-02	Reset/logout	Reset email; logout revokes local access, clears session and prevents another user seeing cached data
AUTH-03	App lock	Optional biometric/PIN with secure fallback; lock on configured inactivity
HOME-01	Dashboard	Display today's limit, spent, remaining, percentage and status; refresh immediately after CRUD
HOME-02	Period selector	Daily, weekly, monthly totals and recent transactions
TX-01	Add expense	Positive integer IDR, category, date/time, optional note and wallet; save locally before reporting success
TX-02	Edit/delete	Recalculate all affected periods; confirmation before delete; sync tombstone
TX-03	Income (P1)	Record separately; income never reduces expense total or silently increases limit
BUD-01	Default daily budget	User sets positive IDR amount, effective from selected date
BUD-02	Date override	Custom limit for a specific day takes precedence over default
BUD-03	Weekly/monthly budget	Independent optional limits; otherwise display sum of applicable daily limits
BUD-04	Warning	At 80% show warning; at 100% show limit reached; above 100% show overspent; still allow recording
HIST-01	History	Date grouping, search, category and period filters, empty state
STAT-01	Reports	Total, daily average, highest spending day, days over budget, category breakdown
STAT-02	Charts	Animated bar/line/donut, readable labels and accessible text equivalents
CAT-01	Categories	Default and custom categories; archive rather than break historical transactions
SYNC-01	Offline	CRUD works offline after initial authentication; pending sync visible
SYNC-02	Restore	Same verified account on new phone restores synced data only
SET-01	Settings	Profile, default budget, theme, notification, security, sync status, logout
EXP-01	Export (P2)	User-selected period; export only own data; warn about sensitive files
SAVE-01	Savings (P2)	Goal amount, progress, optional contributions; no implied bank integration


6. Business rules
- Currency IDR; store money as integer rupiah, not floating point. Validate safe integer range and positive transaction amounts.
- Expense totals exclude deleted records and income. Remaining = limit − expenses; negative remaining is displayed, not clamped.
- Budget utilization = expenses / limit × 100. Unset budget displays “Belum diatur”, not 0% or division by zero.
- Green <80%; amber 80–<100%; red >=100%; distinguish exactly reached from exceeded. Do not block legitimate expenses.
- Example: limit Rp100.000, expense Rp65.000 → remaining Rp35.000, 65%. Add Rp40.000 → remaining −Rp5.000, 105%.
- Default timezone Asia/Jakarta, configurable later. Store timestamps UTC and transaction local date YYYY-MM-DD. Week Monday–Sunday, month calendar month. Budget changes are effective-dated; do not rewrite historical limits implicitly.
- No automatic rollover in MVP. Weekly/monthly derived budgets sum daily limits including overrides; show incomplete budget if some dates have no limit. Independent explicit period limits take precedence.
- Alerts fire once per threshold per period, with persisted deduplication; do not repeatedly notify on every render.
- Financial insight is descriptive, not investment advice. Potential savings are estimates, not actual savings.
7. Design system
Modern premium fintech, emerald green, colorful category icons, generous spacing, rounded cards, subtle gradients and clean typography. Indonesian interface, IDR formatting via Intl.NumberFormat. English brand tagline allowed.
Token	Value
Primary	#064E3B
Secondary	#10B981
Accent	#6366F1
Warning	#F59E0B
Danger	#EF4444
Light background	#F8FAFC
Dark background	#0F172A
Font	Plus Jakarta Sans
Spacing	4, 8, 12, 16, 24, 32 dp
Radius	12–24 dp


Home layout: avatar/greeting and bell; gradient budget card with animated circular progress and period selector; weekly/monthly summaries; spending activity chart; recent transactions; fixed tabs. Avoid excessive gradients, clutter and animation. Touch targets >=48dp, accessible labels, adequate contrast, dynamic font sizes and reduced motion. Never use color alone to indicate status.
Motion and feedback
Interaction	Behavior
Splash/onboarding	Logo fade/scale, optional Lottie illustration
Login	Smooth input focus and validation, no distracting loop
Dashboard	Animated counter and progress ring, clamp visual ring only
Add transaction	Gesture-enabled bottom sheet, keyboard-aware
History	Subtle staggered entry, swipe actions with confirmation
Charts	Animate on first load and period change
Loading	Skeleton shimmer; reduced motion fallback
Empty state	Friendly illustration and actionable CTA
Save	Success toast and light haptic after committed local write
Budget warning	Warning toast; persistent status on dashboard
Delete/logout/restore	Custom SweetAlert-style modal, cancel and explicit confirm
Error	Actionable message and retry where safe
Goal achievement	Optional confetti once (P2)


Transitions 200–350 ms; respect system reduce-motion. SweetAlert2 is web-only; implement native reusable AppAlert with Modal/Reanimated, focus management and Android back handling. Toast success/error/info/warning should be nonblocking and dismissible. Distinguish “Tersimpan di perangkat” from “Tersinkronisasi”. Never show success before persistence.
8. Architecture
```mermaid
flowchart TD
 A[Expo UI] --> R[Repositories / domain services]
 A --> F[Firebase Authentication]
 R --> L[(SQLite)]
 L --> Q[Persistent outbox / sync engine]
 F --> Q
 Q --> G[Google Apps Script HTTPS API]
 G --> V[Verify Firebase ID token and authorize UID]
 V --> S[(Private Google Spreadsheet)]
```
SQLite is the primary working store. Google Sheets is the remote replica/backup. Firebase stores identity only. No direct client access to private Sheets, no service-account keys or Apps Script secrets embedded in APK.
9. Data model
Use UUIDs for records, Firebase UID for ownership, UTC ISO timestamps, local date, integer amounts. Every user-owned table includes user_id; enforce it in every query and server operation. Use foreign keys locally and migrations via PRAGMA user_version. All syncable records include created_at, updated_at, version, deleted_at (nullable). Local-only fields include sync_state and last_sync_error.
Table / Sheet	Main fields
users	user_id PK, display_name, email, timezone, created_at
transactions	id PK, user_id, type expense/income, amount, category_id, wallet_id nullable, note, occurred_at, local_date
categories	id PK, user_id, name, type, icon, color, archived
budgets	id PK, user_id, period daily_default/daily/weekly/monthly, period_start, amount
wallets	id PK, user_id, name, type, archived
saving_goals	id PK, user_id, name, target_amount, target_date, status
settings	user_id PK, theme, currency, timezone, alerts_enabled
sync_logs	operation_id, user_id, status, server_timestamp (no tokens or financial notes)
outbox (local only)	operation_id PK, user_id, entity, entity_id, action, payload, base_version, attempts, next_retry_at
sync_cursor (local only)	user_id PK, cursor, last_success_at


Unique budget key: user_id + period + period_start. Index transactions(user_id, local_date), transactions(user_id, category_id), outbox(user_id, next_retry_at). Default categories: Makanan, Transportasi, Belanja, Tagihan, Kesehatan, Hiburan, Pendidikan, Lainnya. Passwords, PINs and tokens must not be stored in Sheets.
10. Backend API contract
Apps Script web app executes as owner with private spreadsheet; public network reachability does not mean public data access. All protected operations use POST JSON to /exec, with action, idToken, requestId and payload. Apps Script doPost does not reliably expose arbitrary Authorization headers; use HTTPS body token and never log it. No sensitive query strings. Client handles redirects and JSON errors. Verify token via Firebase Identity Toolkit accounts:lookup or another documented secure verifier; confirm project identity, UID and verified email, reject expired/invalid tokens. Never trust client user_id. Validate every action, payload, amount, ownership and size. Use LockService for mutations and idempotency checks.
Action	Payload	Result
bootstrap	{}	Profile, defaults, initial cursor
sync.push	operations[] (bounded batch)	Per-operation ack, conflict or validation error
sync.pull	cursor, limit	Changed records, tombstones, next cursor, hasMore
profile.update	display_name, timezone	Updated profile
account.delete	explicit confirmation + recent authentication	Delete own remote records and coordinate Firebase account deletion


Request example (synthetic):
{"action":"sync.push","idToken":"<firebase-id-token>","requestId":"uuid","payload":{"operations":[{"operationId":"uuid","entity":"transactions","action":"upsert","baseVersion":0,"record":{"id":"uuid","type":"expense","amount":25000,"local_date":"2026-12-14","category_id":"uuid"}}]}}
Response envelope: { "ok": true, "data": {}, "requestId": "uuid" } or { "ok": false, "error": { "code": "UNAUTHENTICATED", "message": "...", "retryable": false }, "requestId": "uuid" }. Apps Script ContentService may not support arbitrary HTTP status codes; use envelope plus network status. Codes: UNAUTHENTICATED, FORBIDDEN, VALIDATION_ERROR, CONFLICT, RATE_LIMITED, INTERNAL_ERROR. Prevent spreadsheet formula injection by writing untrusted text as literal values. Store spreadsheet ID and backend configuration in Script Properties; never log tokens. Account deletion must be tested end-to-end before public release.
11. Sync protocol
1. Local transaction atomically writes record and outbox entry.
2. On connectivity/app foreground/manual sync, obtain fresh Firebase token and push bounded batches for current UID only.
3. Server locks mutation, verifies ownership, deduplicates operation_id, compares base_version, increments version and assigns monotonic change cursor. Durable operation journal must support recovery from partial Sheets writes; do not assume Sheets has ACID transactions.
4. Client marks acknowledged operations synced, pulls changes and applies them transactionally with cursor update.
5. Retry transient failures with exponential backoff/jitter; stop on auth or validation errors until resolved. Keep unsynced data visible.
6. Conflicts: do not silently overwrite money records. Preserve both versions and ask user to keep local or remote; tombstones prevent deleted records reappearing. Retain tombstones until safe compaction policy exists.
7. New device downloads paginated snapshot and subsequent changes; verify counts. Sync only after auth and never mix users. Logout with pending data requires sync or explicit warning and safe retention/discard choice.
12. Security and privacy
- Firebase email/password, email verification, reset flow; enable appropriate abuse protection and password policy. Do not use paid SMS OTP.
- Use Firebase-supported React Native session persistence; if AsyncStorage is required, do not describe it as encrypted. Evaluate secure persistence adapter and token lifecycle before production. SecureStore for supported secrets and app-lock material, not large DB files.
- Use separate per-user local DB or strict UID isolation; clear in-memory state and close DB on logout. App lock is not a replacement for authentication.
- Evaluate SQLCipher via expo-sqlite native build and SecureStore-managed key before storing real financial data; document recovery/key loss and Expo Go limitations. Standard SQLite is not encrypted.
- Spreadsheet private to trusted administrator; users do not receive direct sheet access. Disclose administrator access and Google processing; no public sharing or analytics containing financial details.
- Validate token and ownership on every backend call; test cross-account read/write/delete. Avoid secrets in Git, logs, screenshots, toast messages or APK. Firebase public client config is not a server secret.
- Define retention, export and deletion; require recent authentication for destructive account actions. Backup only synced data; disclose pending sync and restore limitations.
13. Proposed repository structure
DailySpend/
  PRD.md
  app/
    _layout.tsx
    (auth)/login.tsx
    (auth)/register.tsx
    (auth)/forgot-password.tsx
    (tabs)/_layout.tsx
    (tabs)/index.tsx
    (tabs)/history.tsx
    (tabs)/add.tsx
    (tabs)/statistics.tsx
    (tabs)/settings.tsx
  src/
    components/ui/        # AppToast, AppAlert, buttons, cards
    components/finance/   # BudgetRing, TransactionItem, charts
    features/             # auth, transactions, budgets, reports
    db/                   # schema, migrations, repositories
    services/             # firebase, api, sync, notifications
    stores/               # Zustand
    hooks/
    theme/
    utils/
    types/
  backend/apps-script/    # Code.gs, Auth.gs, Sync.gs, Sheets.gs, appsscript.json
  assets/
  tests/
  .env.example
  app.config.ts
  eas.json
  README.md
Keep domain calculations independent of UI; no business logic duplicated in screens. Use typed repositories, parameterized SQL, schema validation and reusable UI components.
14. Development roadmap
Phase	Deliverables	Exit gate
0	Expo setup, dependency compatibility, Firebase/Apps Script token verification spike	Verified login and authorized API test; no paid billing
1	Design tokens, splash, auth, tabs, reusable toast/modal	Auth flow and navigation tested
2	SQLite migrations, transactions, categories, dashboard	Offline CRUD and correct totals
3	Daily limits, overrides, period reports, warnings	Boundary/date tests pass
4	Sync API, private Sheets, outbox, restore	Offline recovery, conflict and cross-user tests pass
5	Charts, calendar, dark mode, app lock, security hardening	Accessibility and privacy checks pass
6	Android APK, release signing, device testing	Installable release and documented setup
7	Optional P1/P2 remaining features	Separate owner approval per module


15. Testing and acceptance
- Unit: 0/unset budget, 79/80/99/100/101%, negative remaining, edits/deletes, income exclusion, leap day, month/week boundary, timezone, historical budget overrides.
- Integration: SQLite migration, atomic outbox, duplicate push, network interruption, expired token, malformed payload, partial server write, conflict, tombstone, restore, account switch and account deletion.
- Security: user A cannot read/change/delete user B records even with forged UID; private sheet cannot be opened by ordinary users; logs contain no tokens; logout hides cached data.
- UI: small Android screen, keyboard, safe area, dark mode, reduced motion, screen reader labels, loading/empty/error states, no double-submit.
- Performance targets (proposed, measure on real device): local save under 500 ms p95, dashboard under 1 s for 10,000 local transactions, smooth animations without blocking JS thread. Cloud sync is asynchronous, no fixed latency guarantee.
- Release gate: no critical security defects, no known data loss, signed APK installs and runs offline, setup/restore instructions documented.
16. Build and deployment
Create Firebase Spark project, enable email/password and configure client SDK. Create private spreadsheet with headers and Apps Script project; deploy web app and test token verification. Use .env.example for public Firebase config and API URL; keep backend secrets in Script Properties. Configure Android package ID (proposed com.ronykriswibowo.dailyspend), icons, splash, permissions and versioning. Run npx expo-doctor, typecheck, lint and tests. EAS preview profile uses Android buildType apk; production distribution may use AAB. Example: eas build --platform android --profile preview. Local Gradle builds are an alternative; protect release keystore. Expo Go is for compatible development features, not full production security testing.
17. Cost and constraints
Target Rp0 recurring service cost: Firebase Spark Auth, SQLite, Apps Script, Sheets, Expo open-source tooling, EAS within free quota or local build. Quotas and policies may change; verify official pricing before release. Sheets has limited concurrent writes, Apps Script runtime/request quotas and no relational transactions; suitable for personal/small-scale use, not guaranteed at scale. No billing activation without approval. If limits become material, propose migration via repository interface, not a silent stack change. Store distribution fees, electricity and internet are outside Rp0 service target.
18. Instructions for coding agents
- Read PRD before coding; implement one phase at a time. Inspect existing repo before modifying; preserve unrelated code.
- Do not change agreed stack, navigation, data model or add paid services without approval. Do not invent credentials or claim integrations work without tests.
- Start with Phase 0 and 1; use synthetic data only until security gates pass. No real financial data in fixtures.
- For each phase report changed files, commands, tests/results, blockers, assumptions and next steps. Keep README and migrations current.
- Use mock adapters for unavailable cloud credentials; label mocks clearly. Never treat mock auth as production auth.
- Stop for owner approval at phase exit. No destructive database reset, public sharing, production deployment or billing changes without explicit approval.
19. Open decisions / risks
- Owner to confirm package ID, default daily limit, optional income/wallet scope, and whether registration is open or invite-only. No preset monetary limit without user choice.
- Google Sign-In and encrypted SQLite require SDK/build compatibility testing. Firebase-to-Apps-Script verification and durable idempotency are mandatory technical spikes.
- Default timezone, Monday week start, no rollover, phase priorities, thresholds and design tokens are proposed defaults; owner may revise.
- This PRD is a design specification, not a tested application. Free-tier quotas and dependency versions have not been live-verified in this document.
20. Official references
- https://docs.expo.dev/
- https://docs.expo.dev/versions/latest/sdk/sqlite/
- https://firebase.google.com/docs/auth
- https://firebase.google.com/pricing
- https://developers.google.com/apps-script/guides/web
- https://developers.google.com/apps-script/guides/services/quotas