# Security Summary — LOGARITHM LEARNING

This audit covers all Firestore collections, client/server boundaries, Admin authentication/allowlist controls, Parent Portal access-code verification, and Code.org CSV processing.

## Collections Audited
1. `admins/{adminUid}` — Admin/teacher UID records (verified email required; admin-only write; immutable `uid`/`createdAt`).
2. `adminAllowlist/{emailId}` — Email allowlist entries (lowercase email-keyed; verified email required; admin-only write).
3. `grades/{gradeId}` — Grade metadata (`4–9`); separated `create` and `update` rules with immutable `gradeNumber`.
4. `lessons/{lessonId}` — Public read restricted strictly to `published == true`; admin-only writes with strict field allowlists and bounds.
5. `materials/{materialId}` — Public read restricted strictly to `published == true`; admin-only writes.
6. `quizzes/{quizId}` — Public read restricted strictly to `published == true`; admin-only writes.
7. `challenges/{challengeId}` — Public read restricted strictly to `published == true`; admin-only writes.
8. `parentReports/{reportId}` — **ZERO public `get`, ZERO public `list`**; locked strictly to verified admins (`isAdmin()`). Stores only `activeCodeHash` (SHA-256) and masked hint (`LOG-••••-XXXX`), never plaintext access codes or raw CSV files.
9. `parentAccessCodes/{codeHash}` — **ZERO public `get`, ZERO public `list`**; keyed by 64-char SHA-256 hex digest (`^[a-f0-9]{64}$`); validates parent report existence via `exists(/databases/$(database)/documents/parentReports/$(incoming().reportId))`; supports immediate revocation (`revoked`) and key rotation.
10. `settings/{settingId}` — Public `get` restricted exclusively to `siteConfig` (`allow list: if isAdmin();`, `allow delete: if false;`), enforcing school name, logo URL, academic year, bounded `enabledGrades` (`4..9`), and homepage announcements.

## Fixed Issues
1. **Removed direct unauthenticated Firestore `get` on `parentReports` and plaintext access-code doc IDs** (`firestore.rules`, `src/services/lmsService.ts`).
2. **Implemented `parentAccessCodes` SHA-256 hash store with immediate revocation and code regeneration**, preventing plaintext secret storage in Firestore.
3. **Implemented Express backend (`server.ts`)** providing `POST /api/parent-reports/verify` (server-side SHA-256 hashing + per-IP 5-attempt / 15-minute lockout returning HTTP `429`) and `POST /api/admin/verify` (`firebase-admin/auth` `verifyIdToken()` checking JWT validity, `email_verified`, and allowlist).
4. **Separated `create` and `update` rules on `grades/{gradeId}`** with `affectedKeys().hasOnly(...)` and immutable `gradeNumber`.
5. **Removed silent fake defaults in Code.org CSV import** (`src/utils/csvParser.ts`) — supports flexible column mapping, multi-row aggregation, missing username/date indicators, and `-1` uncalculable progress markers.

## Remaining Environment / IAM Configuration (Transparent Disclosure)
- **Starter Tier GCP IAM (`roles/datastore.user`)**: Because this AI Studio environment uses Google-hosted Starter Tier without paid billing or an IAM service account attached to the runtime, `firebase-admin/firestore` inside `POST /api/parent-reports/verify` cannot bypass Firestore Security Rules without user-owned GCP IAM credentials (`GOOGLE_APPLICATION_CREDENTIALS` or Cloud Run service account with `roles/datastore.user`). When IAM is absent, `POST /api/parent-reports/verify` honestly returns HTTP `503` (`BACKEND_IAM_REQUIRED`) rather than weakening `firestore.rules` to public reads. `POST /api/admin/verify` (`verifyIdToken`) works with zero IAM.
- **Transitive Dependency Advisory (`@grpc/grpc-js@1.9.16`)**: `bun audit` flags a transitive advisory inside `firebase@^13.4.0` (`@firebase/firestore`); no secrets or insecure client code exist.

## PoC Verification
- Verified `npx eslint firestore.rules` exits `0` with zero security rule warnings/errors and deployed via `fax.DeployRules`.
- Verified `npx tsx --test tests/securityAndCsv.test.ts` passes all unit and HTTP server security tests (unauthenticated `401`, unverified/non-admin `403`, revoked code `403`, rate-limit lockout `429`, CSV grouping & validation).
- Verified `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`) succeed with zero errors.
