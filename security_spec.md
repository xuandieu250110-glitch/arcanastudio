# Security Specification — Arcana Studio Tarot

## 1. Data Invariants
1. **User Profile Ownership (`/users/{userId}`)**:
   - A user profile document can only be read, created, or updated by the authenticated, email-verified user whose `request.auth.uid == userId`.
   - `uid` in the payload must equal `userId` and `request.auth.uid`, and is immutable after creation.
   - `createdAt` must equal `request.time` on creation and remain immutable on update.
2. **Tarot Reading Ownership (`/readings/{readingId}`)**:
   - Every reading belongs strictly to a single user identified by `uid == request.auth.uid`.
   - Unauthenticated users cannot read, list, create, update, or delete any reading.
   - `list` queries are enforced at the rule level via `resource.data.uid == request.auth.uid` so cross-user scraping is impossible even if client queries omit `where('uid', '==', uid)`.
   - `positions` array is bounded (`1 <= size <= 12`) and `followUps` array is bounded (`0 <= size <= 20`).
   - `shuffleMethod` must be strictly one of `['three_piles', 'rectangle', 'arc']`.
   - `createdAt` and `uid` are immutable on update; `updatedAt == request.time`.
3. **Custom Spread Template Ownership (`/spreadTemplates/{templateId}`)**:
   - Templates belong strictly to `uid == request.auth.uid`.
   - `positions` array is bounded (`1 <= size <= 12`).
   - All string fields enforce explicit maxLength limits to prevent resource exhaustion.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: `request.auth == null` attempting to read or create `/readings/r1` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: User A (`uidA`) creating `/readings/r1` with `uid: "uidB"` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection (Create)**: Creating `/readings/r1` with an extra unlisted field `isAdmin: true` -> `PERMISSION_DENIED` (`hasOnly` check).
4. **Shadow Field Injection (Update)**: Updating `/readings/r1` with `affectedKeys` including `uid` or `createdAt` or `ghostField` -> `PERMISSION_DENIED`.
5. **Cross-User Read (`get`)**: User A attempting `get(/readings/userB_reading)` -> `PERMISSION_DENIED`.
6. **Unbounded List Scraping**: User A querying `/readings` without scoping to `uid == uidA` -> `PERMISSION_DENIED` (`allow list: if ... && existing().uid == request.auth.uid`).
7. **ID Poisoning**: Creating `/readings/` with a 500-char ID or invalid characters `../admin` -> `PERMISSION_DENIED` (`isValidId`).
8. **Timestamp Forgery**: Creating `/readings/r1` with client-forged `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
9. **Unverified Email Write**: User with `email_verified: false` attempting to create `/readings/r1` -> `PERMISSION_DENIED`.
10. **PII Cross-User Access**: User A attempting `get(/users/uidB)` -> `PERMISSION_DENIED`.
11. **Array Exhaustion / Invalid Shuffle Method**: Creating `/readings/r1` with `positions.size() == 50` or `shuffleMethod: "hacked"` -> `PERMISSION_DENIED`.
12. **Value Poisoning on Update**: Updating `/readings/r1` `personalNotes` with a non-string (`12345`) or >5000 char string -> `PERMISSION_DENIED` (`isValidReading` wraps update).
