> **Historical artifact — do not re-apply to this delivered source tree.** These patches document an earlier integration stage. The current backend source in `../PadelClub` (in the Fixeh redesign bundle) already includes the corresponding controller/service changes, plus newer auth and schedule work. In particular, normal logout must not be changed back to `logout-all`, and `ActiveUserCache` has been removed from the current source. Re-applying the old patch series can reintroduce obsolete behavior or conflict with current migrations.

# Backend patch — apply order

Source repo: https://github.com/ArvinAlishah/PadelClub (cloned at /tmp/padelclub-backend, commit 2b18b57).
Commits included; origin/main already carries them (`0f50d64`, `f34d62d`, `892736a`, `ed55bd9`).

## Apply

```bash
cd <your PadelClub working copy at 2b18b57>
git am backend-patch/0001-priority1-contract-fixes.patch \
       backend-patch/0002-Implement-Phase-2-notifications-home-slides-extras-f.patch \
       backend-patch/0003-Add-admin-booking-cancel-and-match-result-void-resto.patch \
       backend-patch/0004-Replace-ImageSharp-with-magic-byte-image-check-and-p.patch \
       backend-patch/0005-Add-solution-file-for-root-level-build-and-test.patch
dotnet ef database update   # or apply via your usual pipeline
dotnet build -c Release
dotnet test
```

## Migration list

| Migration | Changes |
|---|---|
| `20261216165830_AddMatchResultsAndProfileFields` | Adds `DominantHand`, `PreferredSide` (int, nullable) to `PlayerProfiles`; creates `MatchResults`, `MatchResultPlayers`, `MatchResultSets` tables with FKs to `Matches`/`PlayerProfiles` and unique index on `MatchResults.MatchId` |
| `20261216175337_Phase2HomeSlidesAndFeedback` | Creates `HomeSlides` and `Feedback` tables with their configuration indexes |

## Endpoints added / changed

Phase 1 (`0001`):
- `POST api/auth/logout-all` — bumps `TokenVersion`, invalidates the active-user cache; existing `OnTokenValidated` revocation check returns 401 for old tokens.
- `POST api/uploads/{kind}` — kinds: `avatar`, `club`, `court`, `listing`, `product`, `slide` (400 otherwise); role-restricted for owner/admin kinds; magic-byte + size validation via `IFileManager`; returns `{ url }`.
- `GET api/profile/stats` — `{ played, wins, losses, winRate, streak, recent[] }` from non-voided results.
- `GET/PUT/DELETE api/matches/{id}/result` — organizer/participant/admin authorization, 48 h edit window; PUT payload `{ teamA: int[], teamB: int[], sets: [{ teamA, teamB }] }`.
- `POST api/admin/matches/{id}/result/void` and `/restore` — audit-logged.
- `GET api/admin/users/{id}` — overview incl. roles, booking count, stats.
- `admin/users/{id}/activate|deactivate` — accept optional `{ reason }` body and write `AuditLogs` rows.
- `ProfileDto`/`ProfileUpdateDto` carry `dominantHand`/`preferredSide`.

Phase 2 (`0002`):
- `NotificationsController` — `GET api/notifications` (paged, `unreadOnly`), `GET unread-count`, `POST`/`PATCH {id}/read`, `POST read-all`, `GET`/`PUT preferences`.
- `HomeSlidesController` — public `GET api/home/slides` (active, display window, ordered); admin CRUD at `api/admin/home-slides`.
- `ClubExtrasController` — `GET/POST api/clubs/{clubId}/extras`, `PUT/DELETE api/clubs/{clubId}/extras/{extraId}` with club-owner/admin guard.
- `FeedbackController` — `POST api/feedback`, `GET api/feedback/me`, admin `GET api/admin/feedback`, `POST api/admin/feedback/{id}/resolve`.
- `CoachesController` — `GET api/coaches`, `GET api/coaches/{id}`, enroll/unenroll, reviews, `me` profile (GET/PUT/POST), `me/students`, `me/slots` (POST/DELETE), `POST api/coaches/{id}/slots/{slotId}/reserve`.
- Admin console — `GET api/admin/dashboard`, `GET api/admin/clubs`, `GET api/admin/clubs/{id}/courts`, `POST api/admin/courts/{id}/activate|deactivate`, `GET api/admin/bookings`, `GET api/admin/bookings/{id}`, `POST api/admin/bookings/{id}/cancel` (refund + audit), `GET api/admin/matches`, `GET api/admin/matches/{id}`, `POST api/admin/matches/{id}/activate|deactivate|result/void|result/restore`, `GET/POST/DELETE api/admin/users/{id}/roles`, `GET api/admin/coaches`, `POST api/admin/coaches/{id}/verify|unverify|activate|deactivate`, `GET api/admin/audit`.

Follow-ups:
- `0003` adds tests for admin booking cancel and admin match-result void/restore.
- `0004` replaces SixLabors.ImageSharp with a file-header magic-byte check and upgrades `Microsoft.Bcl.Cryptography` / `Microsoft.AspNetCore.OpenApi` / `Swashbuckle.AspNetCore`.
- `0005` adds the root `PadelClub.sln`.

Contracts unchanged: camelCase JSON, numeric enums, `{ title, code }` errors, `PagedResult<T>`.

Tests: `dotnet test` — 55 passed, 0 failed, 2 skipped (57 total); `dotnet build -c Release` — 0 errors, 0 warnings (last run on `892736a`/`ed55bd9`).
