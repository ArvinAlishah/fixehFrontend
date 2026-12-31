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

## Validation boundary

- TypeScript type-check and production build are run against the frontend source.
- The backend was not started, no SQL Server was contacted, and no real authentication, upload, booking or payment transaction was run, as requested.
- A successful local type-check/build proves frontend code consistency, not live API availability or database correctness.
