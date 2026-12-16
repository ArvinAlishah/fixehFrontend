# Backend patch — apply order

Source repo: https://github.com/ArvinAlishah/PadelClub (cloned at /tmp/padelclub-backend, commit 2b18b57).
Patch commit: d8c3f549e9a8f0fc6cf4e39f52a077f0cb6bffd1 — "Priority 1 contract fixes".

## Apply

```bash
cd <your PadelClub working copy>
git am backend-patch/0001-priority1-contract-fixes.patch
dotnet ef database update   # or apply via your usual pipeline
dotnet build
```

## Migration list

| Migration | Changes |
|---|---|
| `20261216165830_AddMatchResultsAndProfileFields` | Adds `DominantHand`, `PreferredSide` (int, nullable) to `PlayerProfiles`; creates `MatchResults`, `MatchResultPlayers`, `MatchResultSets` tables with FKs to `Matches`/`PlayerProfiles` and unique index on `MatchResults.MatchId` |

## Endpoints added / changed

- `POST api/auth/logout-all` — bumps `TokenVersion`, invalidates the active-user cache; existing `OnTokenValidated` revocation check returns 401 for old tokens.
- `POST api/uploads/{kind}` — kinds: `avatar`, `club`, `court`, `listing`, `product`, `slide` (400 otherwise); role-restricted for owner/admin kinds; magic-byte + size validation via `IFileManager`; returns `{ url }`.
- `GET api/profile/stats` — `{ played, wins, losses, winRate, streak, recent[] }` from non-voided results.
- `GET/PUT/DELETE api/matches/{id}/result` — organizer/participant/admin authorization, 48 h edit window; PUT payload `{ teamA: int[], teamB: int[], sets: [{ teamA, teamB }] }`.
- `POST api/admin/matches/{id}/result/void` and `/restore` — audit-logged.
- `GET api/admin/users/{id}` — overview incl. roles, booking count, stats.
- `admin/users/{id}/activate|deactivate` — now accept optional `{ reason }` body and write `AuditLogs` rows.
- `ProfileDto`/`ProfileUpdateDto` now carry `dominantHand`/`preferredSide`.

Contracts unchanged: camelCase JSON, numeric enums, `{ title, code }` errors, `PagedResult<T>`.

Tests: `dotnet test` — 47 passed, 0 failed, 2 skipped (49 total).
