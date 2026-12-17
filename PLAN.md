# Fixeh — API Contract Resolution + Design Elevation (PLAN)

## Goal and users
Fixeh is an Iranian padel/tennis court-booking and community platform. This plan resolves every
API contract mismatch found in the audit between `fixehFrontend` (Next.js BFF) and `PadelClub`
(ASP.NET Core / EF Core / SQL Server), then elevates the UI to the selected
**Night Court Precision** design direction: calm dark surfaces, amber accent, precision-first
booking for players of all ages. "Working" means every screen's data flow hits a real backend
route whose verb, DTO and casing match 1:1, and `dotnet build` + `pnpm run typecheck` +
`pnpm run build` + RTL browser checks at 390/1280 px pass.

## Scope
**In scope:** backend Priority 1 (revocation, uploads, profile fields, stats, match results,
admin user detail/audit), backend Priority 2 (notifications, home slides, club extras, feedback,
coaches, admin console), frontend contract fixes, design-token system + UI polish.
**Out of scope for now:** `admin/ai/*` and `admin/external-sources/*` (flagged — needs user
decision before wiring); pushing the backend patch to the `PadelClub` repo (exported as a patch).

## Architecture
- Frontend: Next.js App Router BFF. JWT stays in an httpOnly `padel_session` cookie; browser
  never sees the token. Auth mutations go through dedicated BFF routes (`app/api/auth/*`);
  reads go through the proxy allowlist (`app/api/proxy/[...path]`).
- Backend: ASP.NET Core controllers + EF Core; camelCase JSON, numeric enums, `{ title, code }`
  errors, `PagedResult<T>` — all preserved.
- Backend work happens in `/tmp/padelclub-backend/PadelClub` (clone of ArvinAlishah/PadelClub,
  commit 2b18b57) and ships as a `git format-patch` + migration list the user applies directly.
- Design tokens: one CSS-variable system (`--bg #0E1116`, `--surface`, `--text #E8EDF3`,
  `--heading #F5F8FB`, `--accent #F2B84B`, `--border`, two radii, two shadow levels). No neon
  green, no terracotta, no gradient washes.

## Risks and assumptions
- No push access to `PadelClub` is assumed; deliverable is a patch bundle under `backend-patch/`.
- `dotnet ef migrations add` is used to generate migration classes; if the EF tool cannot be
  installed, migrations are written by hand against the existing snapshot.
- `next-env.d.ts` carries the user's uncommitted change and is never reverted or overwritten.
- Match-result authorization: creator + participants may GET; creator and admins may PUT/DELETE;
  only admins may void/restore.

## Design token plan (Phase 4 brief)
Direction **Night Court Precision** — dashboard layout, sub-60-second booking as the one focal
point. Tokens: `--bg:#0E1116`, `--surface:#161B22`, `--text:#E8EDF3`, `--heading:#F5F8FB`,
`--accent:#F2B84B`, `--border:#2A313B`. Sans Persian family (Vazirmatn), body 16px / 1.7,
5-step type scale, 8px spacing, radius 8/14, shadows subtle only. Self-critique: single amber
accent against calm dark neutrals, no acid green, no cream+terracotta, no ALL-CAPS eyebrows,
no 01/02/03 numbering, one orchestrated entrance per page, icons from one SVG library.

## Phase 1: Contract fixes that unblock live UI flows
Goal: every Priority-1 mismatch gone on both sides.
- [x] Frontend: remove `auth/me` from proxy allowlist (`app/api/proxy/[...path]/route.ts`)
- [x] Frontend: add `app/api/auth/change-password/route.ts` BFF route forwarding to backend
      `auth/change-password`, re-attaching the rotated session cookie on success (existing
      session kept untouched when the upstream call fails)
- [x] Frontend: wire change-password into the account settings UI with Persian validation
      and success/error states (verb fix `PUT rental-owner/me` and `logout-all` logout already
      shipped in commits f75862e/6edd0d5)
- [x] Backend: `POST api/auth/logout-all` — increment `TokenVersion`, invalidate ActiveUserCache
- [x] Backend: `UploadsController` `POST api/uploads/{kind}` — kind allowlist
      (avatar/club/court/listing/product/slide), auth + role checks, size/MIME/magic-byte
      validation, GUID filenames via existing `IFileManager`, returns `{ url }`
- [x] Backend: `DominantHand`/`PreferredSide` enums + columns on `PlayerProfile`, EF migration,
      added to `ProfileDto`/`ProfileUpdateDto`
- [x] Backend: `GET api/profile/stats` returning `{ played, wins, losses, winRate, streak,
      recent[] }` from match results
- [x] Backend: `MatchResult` entity + migration, `GET/PUT/DELETE api/matches/{id}/result`,
      result fields in `MatchDetailDto`, admin void/restore endpoints
- [x] Backend: `GET api/admin/users/{id}` → `AdminUserOverview`; activate/deactivate accept
      `{ reason? }` and write an `AuditLog` entry
- [x] `dotnet build` zero errors; migrations compile; `pnpm run typecheck` + `pnpm run build`
      pass
- Acceptance: player profile saves dominant hand/side and reloads them; stats card shows real
  aggregates; a recorded match result survives reload; admin can open a user overview page;
  logging out invalidates copied tokens; an image upload returns a working `{ url }`.

## Phase 2: Priority-2 feature controllers (backend)
Goal: the six missing feature surfaces match frontend types 1:1.
- [x] `NotificationsController` (list, unread-count, read, read-all, preferences)
- [x] `HomeSlidesController` (public GET + admin CRUD)
- [x] `ClubExtrasController` (entity + migration + CRUD, booking/order integration)
- [x] `FeedbackController` (POST, me, admin list/resolve)
- [x] `CoachesController` (coaches, me, slots, reviews, enroll, students, admin)
- [x] Admin console endpoints (dashboard, clubs, courts, bookings, matches, audit)
- Acceptance: every admin panel view and notification UI loads real data without 404s.

## Phase 3: Frontend resilience for the new surfaces
Goal: no screen crashes on empty/error backend responses.
- [x] Empty/error/permission states for notifications, slides, extras, feedback, coaches views
- [x] Persian inline errors and toasts consistent with action vocabulary
- Acceptance: with the backend feature controllers disabled, panels show invitations to act,
  never unhandled 404/500.

## Phase 4: Night Court Precision design system
Goal: the visual elevation pass across all screens.
- [ ] Token file + Persian type/spacing scale applied app-wide
- [ ] Hero, cards, slot grid, scoreboard polish per the token plan
- [ ] RTL logical properties, mirrored directional icons, reduced-motion support
- Acceptance: RTL browser checks at 390/768/1280 px with zero console errors, zero horizontal
  overflow, WCAG AA contrast.

## Verification gate (every phase)
`dotnet build` (backend), `pnpm run typecheck` + `pnpm run build` (frontend), browser RTL checks
at 390/1280 px, `next-env.d.ts` untouched.
