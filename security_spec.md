# Security Specification — Urban Sprout: Greenhouse Simulator

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId` with a valid ID matching `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).
2. A `GreenhouseSave` at `/users/{userId}/greenhouseSaves/{saveId}` requires an existing parent `/users/{userId}` profile document (Master Gate), and `ownerId` must equal `request.auth.uid`.
3. `createdAt` and `ownerId` are immutable once created (`incoming().createdAt == request.time` on create; `incoming().ownerId == existing().ownerId && incoming().createdAt == existing().createdAt` on update).
4. `updatedAt` must always equal `request.time` on create and update.
5. All arrays (`harvestedBasket`, `orders`, `plots`) have strict upper size bounds (`<= 40`, `<= 5`, `<= 16`) and element-type validation; all strings have strict `.size()` bounds.
6. No client-readable `allow list` without `resource.data.ownerId == request.auth.uid` (and `users` collection forbids listing other users' PII completely).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write** to `/users/uid1` -> Denied (`request.auth == null`).
2. **Cross-user PII read** (`uid2` reading `/users/uid1`) -> Denied (`!isOwner(userId)`).
3. **UID spoofing on create** (`uid1` writing `ownerId: "uid2"`) -> Denied (`data.ownerId == request.auth.uid`).
4. **Shadow field injection** on `/users/uid1` (`{ ..., isAdmin: true }`) -> Denied (`keys().hasOnly(...)`).
5. **Path variable poisoning** (`/users/invalid$$$id` or 500-char ID) -> Denied (`isValidId()`).
6. **Client-forged timestamp** (`createdAt: "2020-01-01"`) -> Denied (`createdAt == request.time`).
7. **Immutable `ownerId` overwrite** on update -> Denied (`incoming().ownerId == existing().ownerId`).
8. **Immutable `createdAt` overwrite** on update -> Denied (`incoming().createdAt == existing().createdAt`).
9. **Orphan subcollection write** (`/users/uid1/greenhouseSaves/main` without parent `/users/uid1`) -> Denied (Master Gate `exists(...)`).
10. **Oversized array / DoW attack** (`plots` with 500 elements) -> Denied (`data.plots.size() <= 16`).
11. **Oversized email string** (`email` > 254 chars) -> Denied (`data.email.size() <= 254`).
12. **Blanket `list` query** on `/users` by another user -> Denied (`allow list: if false`).
