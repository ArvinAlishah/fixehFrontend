# Fixeh frontend — backend API contract

## Source of truth

- Frontend: `ArvinAlishah/fixehFrontend`
- Backend: `ArvinAlishah/PadelClub`
- Backend revision inspected: `ed55bd92dd86ed568aade78b660fcc6b2c8a11d5`
- Backend source date: 2026-12-17

This document records a source-level comparison of frontend request paths, HTTP verbs and the corresponding ASP.NET controller actions. It does not claim that a live API or database transaction was executed.

## Request architecture

- Browser-facing API calls go through the Next.js BFF route `/api/proxy/[...path]`.
- Server-side calls use `lib/api.ts` and construct URLs under `/api/{path}`.
- `API_BASE_URL` configures the backend origin. The local default is `https://localhost:7221`; production requires this environment variable to be set.
- The JWT is kept in the HttpOnly `padel_session` cookie. It is not stored in browser JavaScript or local storage.
- Auth mutations use dedicated Next.js handlers under `app/api/auth/*`; the general proxy does not expose backend auth mutations.
- Uploads use `app/api/upload/[kind]` and are forwarded through the server.

## Verified route groups

| Feature | Frontend request | Backend contract |
|---|---|---|
| Home summary | `GET /home?cityId=&count=` | `HomeController` |
| Home courts | `GET /home/courts?cityId=&count=` | `HomeController.Courts` |
| Home clubs | `GET /home/clubs?cityId=&count=` | `HomeController.Clubs` |
| Open matches | `GET /home/open-matches?cityId=&count=` | `HomeController.OpenMatches` |
| Home slides | `GET /home/slides` | `HomeSlidesController` |
| Clubs | `GET /clubs`, `GET /clubs/{id}` | `ClubsController` |
| Club CRUD | `POST /clubs`, `PUT /clubs/{id}`, submit action | `ClubsController` |
| Club courts | `/clubs/{clubId}/courts` CRUD | `CourtsController` |
| Court detail | `GET /courts/{courtId}` | `CourtPublicController` |
| Court availability | `GET /courts/{courtId}/availability?date=` | `BookingsController.Availability` (absolute route) |
| Availability summary | `GET /courts/{courtId}/availability/summary` | `CourtPublicController` |
| Bookings | `POST /bookings`, `GET /bookings/{id}`, `GET /bookings/mine` | `BookingsController` |
| Booking payment/cancel | `POST /bookings/{id}/pay`, `POST /bookings/{id}/cancel` | `BookingsController` |
| Club booking operations | `GET /bookings/club/{clubId}`, `POST /bookings/{id}/club-cancel`, `POST /bookings/{id}/check-in` | `BookingsController` |
| Locations | `GET /locations/provinces`, `GET /locations/provinces/{provinceId}/cities` | `LocationsController` |
| Profile | `GET /profile`, `PUT /profile`, `GET /profile/stats` | `ProfileController` |
| Friends | `GET /friends`, `GET /friends/requests`, request/accept/reject/block actions | `FriendsController` |
| Coaches | `GET /coaches`, `GET /coaches/{id}`, `GET/PUT /coaches/me`, slot and review actions | `CoachesController` |
| Wallet | `GET /wallet`, ledger, top-up and withdrawal actions | `WalletController` |
| Products | `GET /products`, `GET /products/{id}`, create/update/delete | `ProductsController` |
| Orders | `POST /orders`, `GET /orders/mine`, detail/pay/cancel/deliver/refund actions | `OrdersController` |
| Payment gateway callback | `GET /payments/callback` | `PaymentsController.Callback` (anonymous callback/redirect) |
| File uploads | `POST /uploads/{kind}` with multipart field `file` | `UploadsController.Upload`; allowed kinds are avatar, listing, club, court, product, slide |
| Club extras | `/clubs/{clubId}/extras` read/create/update/delete | `ClubExtrasController` |
| Rental owner | `POST /rental-owner/apply`, `GET/PUT /rental-owner/me`, dashboard | `RentalOwnerController` |
| Listings | `GET /listings`, mine/detail/create/update/submit/delete | `ListingsController` |
| Match participation | `GET /matches`, mine/detail/create/update/join/leave/cancel/invites | `MatchesController` |
| Match shares | `GET/PUT /matches/{matchId}/shares`, `POST /matches/{matchId}/pay` | `MatchPaymentsController` |
| Match ratings | `GET/POST /matches/{matchId}/ratings` | `MatchRatingsController` |
| Match results | `GET/PUT/DELETE /matches/{matchId}/result` | `MatchResultsController` |
| Tournaments | list/detail/teams/respond actions | `TournamentsController` |
| Tournament management | `/manage/tournaments` create/update/registration/seeds/schedule/result/walkover/cancel | `TournamentManagementController` |
| Notifications | list, unread count, read/read-all and preferences | `NotificationsController` |
| Feedback | submit and own feedback | `FeedbackController` |
| Admin dashboard/audit | `GET /admin/dashboard`, `GET /admin/audit` | `AdminDashboardController`, audit controller |
| Admin bookings | list/detail/cancel | `AdminBookingsController` |
| Admin clubs/courts | list, court list, activate/deactivate | `AdminClubsController` |
| Admin coaches | list, verify/unverify, activate/deactivate | `AdminCoachesController` |
| Admin rental owners | list, approve/revoke | `AdminRentalOwnersController` |
| Admin listings | review queue and approve/reject actions | `ListingsController` (admin policy) |
| Admin slides | list/create/update/delete | `HomeSlidesController` |
| Admin feedback | list and resolve | `FeedbackController` |

For mutation calls, the frontend explicitly supplies `PUT` or `DELETE` where the backend declares those verbs; calls without a verb use the shared `POST` default. The important verified examples include profile and rental-owner profile updates, coach profile updates, product/court/extra updates, match-share and match-result updates, tournament schedule/seeds updates, and deletes for courts, extras, listings and match results.

## DTO and enum notes

- The backend friend contract is `FriendDto(PlayerProfileId, Name, AvatarUrl, SkillLevel)`; the frontend DTO is in `lib/friends.ts`.
- `PlayerSkillLevel` is numeric and defined by the backend as: 1 Beginner, 2 Intermediate, 3 UpperIntermediate, 4 Advanced, 5 Professional. The Fixsho filters and labels now use these exact values.
- Profile and player statistics are based on `ProfileDto` and the backend profile statistics response; they are not generated fixture values.

## Deliberately unsupported backend capabilities

These are not present in the inspected backend revision and must not be presented as working API features:

1. **Public player directory:** `PlayersController` has `GET /players/{playerProfileId}`, but no `GET /players?page=...` listing endpoint. Fixsho previously called that nonexistent list route and displayed locally generated city/fair-play/win-rate/preferred-time fields. It now consumes the real `GET /friends` response and only displays fields returned by `FriendDto`. Discovering arbitrary players requires a real directory/search endpoint in the backend.
2. **Admin AI keys:** no `/admin/ai/*` controller endpoints exist in this backend revision.
3. **Admin external sources:** no `/admin/external-sources/*` controller endpoints exist in this backend revision.

The latter two screens now show an explicit unavailable state and are removed from the active admin navigation. No placeholder request is sent.

## FE-001 — blocked backend contracts (social & profile MVP)

All contracts below are **BLOCKED**: none of these endpoints exist in the inspected backend revision, so no UI is built against them until the backend confirms. Shared preamble for every contract in this section:

- Session: `padel_session` HttpOnly cookie through `/api/proxy/[...path]`.
- Default list pagination: `page` (1-based) + `pageSize` (default `20`, capped server-side).
- Standard error semantics apply to all: `401` not signed in, `403` signed in but not allowed, `404` nonexistent or hidden (never `403`, to avoid existence leaks), `409` state conflict, `422` validation, `429` rate limit, `500` unexpected.
- Error body shape follows the existing backend error payload consumed by `lib/errors.ts`.

### B1 — Public profile social fields

Extend `GET /players/{playerProfileId}` with: `username, bio, avatarUrl, followersCount, followingCount, postsCount, isFollowing, isOwner`.

- **Optional, pending product privacy approval (NOT mandatory public fields):** `cityId, provinceId, dominantHand, preferredSide`. Do not serialize them until the product team signs off.
- Current response is stats-only (`playerProfileId, name, skillLevel, ratingAverage, ratingCount, matchesPlayed`) with no viewer context.
- Privacy: never serialize `mobile`, `email`, or any wallet field (including `balanceAfter`) publicly. Hidden/deactivated profiles return `404`, not `403`.
- Ownership rule: owner check must be `profile.playerProfileId === player.playerProfileId`, never `userId`.
- **Cache constraint:** `app/players/[id]/page.tsx` currently uses `fetchPublic(..., 60)` (60-second shared cache). Viewer-specific fields (`isFollowing`, `isOwner`) MUST NOT be served from a shared public cache. Once those fields exist, either (a) split viewer-state into a separate authenticated lookup, or (b) disable shared caching (`no-store`) for this route. The cache policy must be decided before `isFollowing`/`isOwner` ship.
- `bio`: `Profile.description` already exists in the backend (`ProfileDto`). Either expose it as `bio` on `GET /players/{id}` (one field, renamed in transport) or add `username` as a short handle only — never introduce a third overlapping field.

### B2 — Unique username

`username` is absent from both `Profile` and `ProfileUpdatePayload` (`lib/profile.ts`).

- `PUT /profile/username` — body `{ username }`. Rules: 3–32 chars, `[a-zA-Z0-9_]`, case-insensitively unique. Errors: `409` taken, `422` invalid format, `401` anonymous.
- `GET /profile/username/available?username=<value>` — response `{ available: boolean }`. `429` on abusive checking frequency.

### B3 — Posts & images

- `POST /posts` — body `{ text?, imageKey? }` → `201` + `PostDto`.
  - Text-only post: `text` **required**, 1..1000 characters.
  - Image post (`imageKey` set): `text` **optional**, 0..1000 characters (a caption). Do not require `text` when `imageKey` is present.
  - Validation: `422` when neither `text` nor `imageKey` is provided, or `text` exceeds 1000 chars.
- `GET /posts?username=&page=&pageSize=20` → `Paged<PostDto>`; `PostDto` includes `likesCount, commentsCount, likedByViewer, isMine, imageUrl, createdAt`. `imageUrl` must be a relative `/uploads/...` path compatible with `resolveMediaUrl`.
- `DELETE /posts/{id}` — author only; `403` for a signed-in non-author who can see the post, `404` if nonexistent (no existence leak).
- `PATCH /posts/{id}` — **optional**, document only if the backend supports editing: body `{ text }` (same length rules as creation, caption editable only if the post has an image); author only, same `403`/`404` ownership rules as delete.
- Uploads: reuse `POST /uploads/{kind}`. The BFF route `app/api/upload/[kind]/route.ts` currently allows kinds `avatar, listing, club, court, product, slide`. A new backend `kind=post` plus a BFF allowlist extension is required before any post image upload; do not extend the frontend allowlist unilaterally.

### B4 — Likes & comments

A like toggle endpoint is explicitly **not** idempotent and is rejected. Instead:

- `PUT /posts/{postId}/like` — idempotent like; liking twice returns the same result. Response `{ likesCount, likedByViewer }`. Errors: `401` anonymous, `403` viewer blocked by the author, `404` post nonexistent/hidden, `429` rate limit.
- `DELETE /posts/{postId}/like` — idempotent unlike; unliking when not liked returns the same result. Response `{ likesCount, likedByViewer }`. Same `401/403/404` semantics.
- `GET /posts/{postId}/comments?page=&pageSize=20` → `Paged<CommentDto>` (`CommentDto`: `id, authorPlayerProfileId, authorName, authorAvatarUrl, text, createdAt, isMine`).
- `POST /posts/{postId}/comments` — body `{ text }`, 1..500 chars. `422` invalid, `429` spam.
- `DELETE /comments/{id}` — **ownership rules:** author of the comment may delete; the post author may also delete comments on their own post. `403` signed-in but neither author (comment remains visible), `404` comment nonexistent or already deleted.

### B5 — Follow / unfollow & lists (distinct from `/friends`)

These are one-way links and must never be conflated with the bidirectional `FriendsController` contract.

- `POST /players/{playerProfileId}/follow` — follow. Errors: `401` anonymous, `404` nonexistent or hidden `playerProfileId`, `409` already following, `422` invalid id, `429` rate limit. Self-follow policy: backend to confirm (proposed `422`).
- `DELETE /players/{playerProfileId}/follow` — unfollow. Errors: `401`, `404` nonexistent/hidden profile, `409` not currently following, `422` invalid id.
- `GET /players/{playerProfileId}/followers?page=&pageSize=20` → `Paged<FollowerDto>` (`FollowerDto`: `playerProfileId, name, avatarUrl, skillLevel, followedByViewer`).
- `GET /players/{playerProfileId}/following?page=&pageSize=20` → `Paged<FollowerDto>`.
- `404` on either list when the profile is nonexistent/hidden.

### B6 — Persistent favorites

Server-side persistence per `playerProfileId` is required. No `localStorage` fakes and no placeholder UI until this exists.

- `GET /favorites?page=&pageSize=20` → `Paged<FavoriteDto>`.
- `POST /favorites` — body: `clubId` **xor** `courtId`. `422` when both or neither is supplied, `409` duplicate favorite, `401` anonymous.
- `DELETE /favorites/{id}` — `404` nonexistent or not owned; `403` owned by another player is not used (see B1/B7 rule: report `404` to avoid existence leaks).

### B7 — Transaction details & receipts

Warning: `LedgerItem` (`lib/wallet.ts`) is a **wallet ledger entry, not a receipt** — it carries no payment status, gateway reference or receipt. The dashboard therefore labels its wallet slice strictly «گردش اخیر کیف پول» (read-only), and no receipt UI may exist until these endpoints ship.

- `GET /wallet/transactions/{ledgerItemId}` → `TransactionDetailDto { ledgerItemId, status, paymentId, gatewayReference, trackingCode, paidAt, receiptUrl, amount, type, direction, createdAt }`. Errors: `401` anonymous; **`404`** when the transaction does not exist or does not belong to the authenticated player (do **not** return `403` for another player's id — that leaks existence; consistent with the B1 rule).
- `GET /payments/{paymentId}/receipt` → receipt document/URL. Same `404` semantics: a payment the authenticated player does not own returns `404`, never `403`.

### B8 — `bookings/mine` pagination

Current contract is a plain unpaginated `Booking[]`. Recorded as a **known backend performance limitation**; the dashboard reuses the same unpaginated key until the backend ships a paged variant.

- Proposed (backward compatible): `GET /bookings/mine/paged?page=&pageSize=20&status=&from=&to=` → `Paged<Booking>`.
- The frontend switches to it only after backend confirmation and adds no second unpaginated call in the meantime.

### B9 — Social notification types

`NotificationItem.type` is backend-numeric. Needed from the backend: the authoritative `type → typeText → dataJson` table for the social events (follow, new post, like, comment, reply, mention) so the view can deep-link. Until then the notifications view renders `typeText`/`title`/`body` only, and unknown numeric types must render as generic notifications — never guess a type label in the frontend.

## Validation boundary

- TypeScript type-check and production build are run against the frontend source.
- The backend was not started, no SQL Server was contacted, and no real authentication, upload, booking or payment transaction was run, as requested.
- A successful local type-check/build proves frontend code consistency, not live API availability or database correctness.
