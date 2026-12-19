# Security Specification — ZipToAPK

## Data Invariants
1. Every document under `/users/{userId}` can only be read or written by the verified authenticated user matching `userId`.
2. Every document under `/users/{userId}/projects/{projectId}` must belong to `userId` (`ownerId == request.auth.uid`), have `id == projectId`, and can only be read, listed, created, updated, or deleted by `userId`.
3. `createdAt` and `uid` / `ownerId` / `id` are immutable after creation; `createdAt` and `updatedAt` must match `request.time`.
4. All strings have explicit `.size()` limits; `packageId`, hex colors, and document IDs match strict regex patterns.
5. No shadow/extra fields are permitted on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly`).
6. All writes require `request.auth != null && request.auth.token.email_verified == true`.

## Dirty Dozen Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read on `/users/{uid}`.
2. Cross-user read on `/users/{otherUid}`.
3. Unverified email user creating `/users/{uid}`.
4. Shadow field injection on `/users/{uid}` (`{ ..., isAdmin: true }`).
5. Spoofed `uid` on `/users/{uid}` (`uid: "someone-else"`).
6. Mutating `createdAt` on `/users/{uid}` update.
7. Cross-user create inside `/users/{otherUid}/projects/{id}`.
8. Invalid `packageId` format (`"INVALID"`).
9. Oversized `appName` (> 80 chars).
10. Invalid `themeColor` (not `#RRGGBB`).
11. Mutating `ownerId` on `/users/{uid}/projects/{id}` update.
12. Cross-user `list` query on `/users/{otherUid}/projects`.
