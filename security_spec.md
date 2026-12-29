# JTJ — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every member document is keyed by Firebase Authentication UID (`users/{firebaseUID}`).
2. Regular users cannot self-assign `role`, `membershipStatus: "approved"`, or `isScholar: true`. Only verified bootstrap Super Admin (`lakhaniaamir777@gmail.com`) or trusted `admins/{uid}` Super Admin records can grant elevated privileges or approve memberships.
3. `users/{uid}` contains PII (`email`) and is readable only by its owner or an Admin. `list` on `users` is restricted to Admins.
4. `users/{uid}/japaneseProgress/main`, `users/{uid}/studyLogs/{logId}`, and `users/{uid}/personalAchievements/{achievementId}` are strictly owner-only (`request.auth.uid == uid`). No other member or admin can read or mutate another member's private study records.
5. `directory/{uid}` omits email addresses and is readable only by approved JTJ members (`visibility == 'members'`).
6. Shared content (`resources`, `events`, `announcements`, `achievements`) is readable only by approved JTJ members (`isApprovedMember()`). Unapproved (`pending` / `suspended`) accounts are denied access at the database level.
7. Event registrations are stored at `events/{eventId}/registrations/{userId}` with atomic `registrationCount` synchronization via `getAfter(...)` on `events/{eventId}`.
8. All timestamps (`joinedAt`, `updatedAt`, `createdAt`, `registeredAt`, `uploadedAt`, `publishedAt`, `recordedAt`) must equal `request.time`.
9. Every string and array is strictly size-bounded and all document IDs pass `isValidId()`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Admin Role Escalation**: Member A sends `PATCH users/uidA` with `{ role: "super_admin" }` -> **DENIED**.
2. **Self-Approval Bypass**: New unapproved user sends `CREATE users/uidB` with `{ membershipStatus: "approved" }` -> **DENIED**.
3. **Cross-User Tracker Read**: Member A reads `users/uidB/japaneseProgress/main` -> **DENIED**.
4. **Cross-User Study Log Read/List**: Member A queries `users/uidB/studyLogs` -> **DENIED**.
5. **Cross-User Study Log Write**: Member A creates `users/uidB/studyLogs/log1` with `{ uid: "uidB" }` -> **DENIED**.
6. **Shadow Field Injection**: Member A sends `UPDATE users/uidA` with `{ isVerified: true, bio: "hi" }` -> **DENIED** (`hasOnly` + blueprint).
7. **Unverified Admin Email Spoof**: Caller has `email: "lakhaniaamir777@gmail.com"` with `email_verified: false` -> **DENIED**.
8. **PII Email Scrape**: Approved Member A lists `users` collection to harvest member emails -> **DENIED**.
9. **Pending User Shared Resource Access**: Pending Member C reads `resources/res1` or `events/ev1` -> **DENIED**.
10. **Value Poisoning**: Member A updates `users/uidA` with `bio` containing 50KB string or `hiraganaProgress.learned: 999` -> **DENIED**.
11. **Registration Count Desync**: Member A writes `events/ev1/registrations/uidA` without atomically incrementing `events/ev1.registrationCount` -> **DENIED**.
12. **Timestamp Forgery**: Member A writes `studyLogs/log1` with client-chosen `createdAt: 2020-01-01` instead of `request.time` -> **DENIED**.
