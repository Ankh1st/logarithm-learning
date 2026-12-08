# Security Specification — LOGARITHM LEARNING

## 1. Data Invariants
1. Only verified authenticated administrators (`email_verified == true` AND present in `/adminAllowlist/{email}` OR `/admins/{uid}` OR bootstrapped admin email) may create, update, publish, unpublish, or delete `/grades`, `/lessons`, `/materials`, `/quizzes`, `/challenges`, `/parentReports`, `/parentAccessCodes`, `/settings`, `/admins`, or `/adminAllowlist`.
2. Public (unauthenticated) students may only read (`get` / `list`) `/lessons`, `/materials`, `/quizzes`, and `/challenges` where `published == true`, public grade metadata in `/grades`, and single configuration document `/settings/siteConfig` (`get` only, no `list`).
3. `/parentReports/{reportId}` and `/parentAccessCodes/{codeHash}` enforce **zero public reads and zero public list queries**. Only verified administrators (via Admin UI) or the trusted backend API (`POST /api/parent-reports/verify`) using SHA-256 access code hashes + per-IP rate limiting may verify a parent code and return a single student's report.
4. Plaintext parent access codes are **never** stored in Firestore documents or document IDs; only the SHA-256 hash (`^[a-f0-9]{64}$`) and masked hint (`LOG-••••-XXXX`) are persisted.
5. All document IDs are validated against `^[a-zA-Z0-9_\-]+$` (max 128 chars), emails against lowercase email regex, and SHA-256 hashes against `^[a-f0-9]{64}$`.
6. All strings and arrays enforce strict size bounds (`<= 100` for report activities, `<= 200` for quiz questions, `<= 6` for enabledGrades, `<= 20000` for lesson content).
7. Timestamps (`createdAt`, `updatedAt`) are strictly bound to `request.time`, and `createdAt` + `authorUid` / `importedByUid` / `createdByUid` are immutable after creation.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Lesson Create**: Anonymous write to `/lessons/test-1`.
2. **Unverified Admin Email Spoof**: User with bootstrapped email and `email_verified: false` writing `/lessons/test-spoof`.
3. **Self-Assigned Admin Escalation**: Regular user writing `/admins/{theirUid}` or `/adminAllowlist/{theirEmail}`.
4. **Shadow Field Injection on Lesson**: Admin creating a lesson with an undeclared ghost field `{ isSuperFeatured: true }`.
5. **Out-of-Range Grade Number**: Admin creating a lesson/material/quiz/challenge with `grade: 12` (outside 4..9).
6. **Oversized Content String (Denial of Wallet)**: Admin creating a lesson with `content` > 20,000 chars.
7. **Author UID Spoofing**: Admin creating a lesson with `authorUid: 'someone_else'`.
8. **Client-Forged Timestamp**: Admin creating any document with `createdAt != request.time`.
9. **Unauthenticated Draft Read**: Unauthenticated student reading unpublished `lessons`, `materials`, `quizzes`, or `challenges` (`published == false`).
10. **Public Parent Report Read & Enumeration (`get` / `list`)**: Unauthenticated parent attempting direct Firestore `get` or `list` on `/parentReports` or `/parentAccessCodes`.
11. **Orphan Parent Access Code Creation**: Admin attempting to write `/parentAccessCodes/{hash}` pointing to a non-existent `reportId`.
12. **Immutable Field Tampering & Public Settings Enumeration**: Updating `createdAt` / `authorUid` / `codeHash`, deleting `/settings/siteConfig`, or calling `list` on `/settings`.
