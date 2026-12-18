# API contract audit — Fixeh Frontend / PadelClub

**Backend revision inspected:** `ed55bd92dd86ed568aade78b660fcc6b2c8a11d5` (2026-12-17)  
**Scope:** source-level route, HTTP verb and DTO comparison. No backend runtime was started.

## Corrected during this pass

- Replaced Fixsho's nonexistent `GET /api/players?page=1&pageSize=20` directory request with the existing `GET /api/friends` endpoint.
- Removed locally generated city, fair-play score, win rate and preferred-time values from Fixsho.
- Removed the misleading Fixsho "invite to game" action; it had called the friend-request endpoint rather than a match invitation endpoint.
- Added shared friend DTO types matching `FriendsDtos.cs`.
- Corrected Fixsho's skill-level labels to match the backend enum values (4 = Advanced, 5 = Professional).
- Disabled admin AI-key and external-source pages because the inspected backend has no corresponding controllers or routes; removed those links from the active admin navigation.

## Verified feature groups

- Home summary, courts, clubs, open matches and public slides.
- Club and court details, club court CRUD, public court availability and availability summary.
- Booking create/read/mine/pay/cancel and club operations (club cancel and check-in).
- Province/city lookups.
- Profile read/update/statistics.
- Friends list, friend requests, blocks and request actions.
- Coach browse/detail, enrollment, reviews, own profile and slot operations.
- Payment callback, multipart file uploads, feedback submission and own feedback.
- Wallet, ledger, top-up and withdrawal workflows.
- Product CRUD, club extras and order workflows.
- Rental-owner application/profile/dashboard.
- Marketplace listing browse/create/update/submit/delete and admin review.
- Match browse/create/update/join/leave/cancel/invites, shares, payments, ratings and results.
- Tournament browse/team actions and management actions.
- Notifications/preferences, feedback, admin dashboard/audit, bookings, clubs/courts, coaches, rental owners, listings, slides and feedback.

## Remaining backend contract gaps

| Capability | Frontend state | Backend state |
|---|---|---|
| Search/discover all players | Fixsho uses friends only | No public player-list endpoint; only `GET /players/{playerProfileId}` |
| Admin AI-key management | Explicit unavailable state | No matching controller/action |
| Admin external-source management | Explicit unavailable state | No matching controller/action |

## Security and transport

- Browser calls are routed through the Next.js BFF.
- JWT remains in the HttpOnly session cookie.
- Server-side backend origin is configured using `API_BASE_URL`; production fails explicitly when it is missing.
- Auth mutations use dedicated BFF handlers rather than passing JWTs to browser code.

## Validation

- `npm run typecheck`: passed.
- `npm run build`: passed (Next.js 16.5.1 production build and static page generation).
- `git diff --check`: passed.
- No backend process, database connection, real login, payment or booking transaction was run. This follows the requested source-only verification scope.
