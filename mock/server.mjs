#!/usr/bin/env node
// ------------------------------------------------------------------
// سرور ماک «فیکسه» — جایگزین بک‌اند ASP.NET برای اجرای فرانت‌اند
//
// اجرا:      node mock/server.mjs     (پورت ۴۱۰۰)
// دیتابیس:   کاملاً درون حافظه (بدون وابستگی خارجی)
// قرارداد:   مسیرها و شکل JSON مطابق Controllers و Dtos بک‌اند واقعی است؛
//            همه‌ی پاسخ‌ها camelCase و خطاها با قالب ProblemDetails هستند.
// ------------------------------------------------------------------

import http from "node:http";
import crypto from "node:crypto";
import {
  db, uploads, nextId, NOTIFICATION_TYPES, userById, TEHRAN_OFFSET_MS,
  cityById, tehranDateKey, tehranHourIso, slotsForDate, slotFree, slotPrice, nowIso,
} from "./data.mjs";
import { colorFromString, solidWebp } from "./webp.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// بانک عکس نمونه: تصاویر واقعی WebP (زمین پدل، تجهیزات، آواتار) که برای داده‌های
// از پیش ثبت‌شده و آپلودهای ماک به‌صورت قطعی (بر اساس هش نام فایل) سرو می‌شوند.
const SEED_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "seed-images");
const seedImages = { scene: [], product: [], avatar: [] };
for (const f of fs.readdirSync(SEED_DIR).sort()) {
  const bytes = fs.readFileSync(path.join(SEED_DIR, f));
  if (f.startsWith("scene-")) seedImages.scene.push(bytes);
  else if (f.startsWith("product-")) seedImages.product.push(bytes);
  else if (f.startsWith("avatar-")) seedImages.avatar.push(bytes);
}

function seedImageFor(pathname) {
  const folder = pathname.split("/")[2] ?? "";
  let bank = seedImages.scene;
  if (folder === "Profiles") bank = seedImages.avatar;
  else if (folder === "Products") bank = seedImages.product;
  const hash = crypto.createHash("md5").update(pathname).digest();
  return bank[hash[0] % bank.length];
}

const PORT = 4100;
const HOST = "127.0.0.1";
// آدرس صفحه‌ی نتیجه‌ی پرداخت در فرانت‌اند (قرارداد PaymentService.FrontendUrl)
// آدرس نسبی؛ از طریق پروکسی BFF هر مبدأ (لوکال یا پنل پیش‌نمایش) درست کار می‌کند
const FRONTEND_RESULT_URL = "/payment/result";
// آدرس درگاه ماک؛ مرورگر باید بتواند این آدرس را باز کند
const MOCK_PUBLIC_BASE = `http://127.0.0.1:${PORT}`;

// ------------------------------------------------------------------
// ابزارهای پایه
// ------------------------------------------------------------------

class ProblemError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function problem(status, code, message) {
  return new ProblemError(status, code, message);
}

function traceId() {
  return crypto.randomUUID();
}

function created(body) {
  return { __status: 201, body };
}

function ok(body) {
  return { __status: 200, body };
}

function paged(items, page, pageSize, total = items.length) {
  return { items, total, page, pageSize };
}

function pageParams(query, defaultSize = 20) {
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.get("pageSize") ?? String(defaultSize), 10) || defaultSize));
  return { page, pageSize };
}

function slicePage(items, page, pageSize) {
  return items.slice((page - 1) * pageSize, page * pageSize);
}

function fullName(user) {
  return `${user.name} ${user.lastName}`.trim();
}

function playerProfile(user) {
  // شناسه‌ی پروفایل بازیکن = شناسه‌ی کاربر (قرارداد ساده‌شده‌ی ماک)
  return { playerProfileId: user.id, name: fullName(user), avatarUrl: user.avatarUrl, skillLevel: user.skillLevel };
}

// ------------------------------------------------------------------
// احراز هویت: توکن ماک «mock_<userId>_<Role>_<rand>»؛ نقش داخل توکن است.
// ------------------------------------------------------------------

const TOKEN_RE = /^mock_(\d+)_(\w+?)(?:_[0-9a-f]{8,})?$/;

function makeToken(user, role) {
  const token = `mock_${user.id}_${role}_${crypto.randomBytes(6).toString("hex")}`;
  db.tokens.set(token, { userId: user.id, role, createdAt: Date.now() });
  return token;
}

function authContext(req) {
  const header = req.headers["authorization"] ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  const token = match[1];
  const parsed = TOKEN_RE.exec(token);
  if (!parsed) return null;
  const user = userById(Number(parsed[1]));
  if (!user || !user.isActive) return null;
  const role = parsed[2];
  if (!user.roles.includes(role)) return null;
  return { user, role };
}

function requireAuth(ctx) {
  if (!ctx.auth) throw problem(401, "UNAUTHORIZED", "برای این کار باید وارد شوید.");
  return ctx.auth;
}

function requireRole(ctx, ...roles) {
  const auth = requireAuth(ctx);
  if (!roles.includes(auth.role)) throw problem(403, "FORBIDDEN", "اجازه‌ی انجام این کار را ندارید.");
  return auth;
}

function requireAdmin(ctx) {
  const auth = requireAuth(ctx);
  if (auth.role !== "Admin" && auth.role !== "SuperAdmin") {
    throw problem(403, "FORBIDDEN", "این بخش فقط برای مدیران سایت است.");
  }
  return auth;
}

function requirePlayer(ctx) {
  const auth = requireAuth(ctx);
  return auth;
}

function requireOwner(ctx) {
  const auth = requireAuth(ctx);
  if (auth.role !== "ClubOwner" && auth.role !== "Admin" && auth.role !== "SuperAdmin") {
    throw problem(403, "FORBIDDEN", "فقط اجاره‌دهنده به این بخش دسترسی دارد.");
  }
  return auth;
}

function loginResponse(user, role, ticket = null) {
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  return {
    requiresRoleSelection: false,
    ticket: ticket ?? null,
    accessToken: makeToken(user, role),
    expiresAt,
    role,
    roles: user.roles,
  };
}

// ------------------------------------------------------------------
// خواندن بدنه‌ی درخواست (JSON و multipart)
// ------------------------------------------------------------------

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function readJsonBody(req) {
  const raw = await readRawBody(req);
  if (raw.length === 0) return {};
  try {
    return JSON.parse(raw.toString("utf8"));
  } catch {
    throw problem(400, "INVALID_BODY", "بدنه‌ی درخواست معتبر نیست.");
  }
}

/** تجزیه‌ی ساده‌ی multipart/form-data */
function parseMultipart(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType ?? "");
  if (!match) return null;
  const boundary = Buffer.from(`--${match[1] || match[2]}`);
  const fields = {};
  const files = [];
  let pos = buffer.indexOf(boundary);
  while (pos !== -1) {
    const start = pos + boundary.length;
    const next = buffer.indexOf(boundary, start);
    if (next === -1) break;
    let part = buffer.slice(start, next);
    // حذف \r\n ابتدا و انتهای پارت
    if (part.slice(0, 2).toString("binary") === "\r\n") part = part.slice(2);
    if (part.slice(-2).toString("binary") === "\r\n") part = part.slice(0, -2);
    const headerEnd = part.indexOf("\r\n\r\n");
    if (headerEnd !== -1) {
      const headerText = part.slice(0, headerEnd).toString("utf8");
      const bodyBuf = part.slice(headerEnd + 4);
      const nameMatch = /name="([^"]*)"/i.exec(headerText);
      const fileMatch = /filename="([^"]*)"/i.exec(headerText);
      const typeMatch = /content-type:\s*([^\r\n]+)/i.exec(headerText);
      if (nameMatch) {
        if (fileMatch) {
          files.push({
            field: nameMatch[1],
            filename: fileMatch[1],
            contentType: typeMatch ? typeMatch[1].trim() : "application/octet-stream",
            data: bodyBuf,
          });
        } else {
          fields[nameMatch[1]] = bodyBuf.toString("utf8");
        }
      }
    }
    pos = next;
  }
  return { fields, files };
}

// ------------------------------------------------------------------
// نگاشت دیتای خام به DTOهای بک‌اند (همه camelCase)
// ------------------------------------------------------------------

function clubRating(clubId) {
  const rows = db.clubReviews.filter((r) => r.clubId === clubId);
  if (rows.length === 0) return { average: 0, count: 0 };
  const sum = rows.reduce((a, r) => a + r.rating, 0);
  return { average: Math.round((sum / rows.length) * 10) / 10, count: rows.length };
}

function courtRating(courtId) {
  const rows = db.clubReviews.filter((r) => r.courtId === courtId);
  if (rows.length === 0) return { average: 0, count: 0 };
  const sum = rows.reduce((a, r) => a + r.rating, 0);
  return { average: Math.round((sum / rows.length) * 10) / 10, count: rows.length };
}

function clubCover(club) {
  return club.images?.[0]?.imageUrl ?? null;
}

function clubCardDto(club) {
  const rating = clubRating(club.id);
  const courts = db.courts.filter((c) => c.clubId === club.id && c.isActive);
  return {
    id: club.id,
    name: club.name,
    cityName: cityById.get(club.cityId)?.name ?? "",
    coverImageUrl: clubCover(club),
    averageRating: rating.average,
    ratingCount: rating.count,
    courtsCount: courts.length,
    minHourlyRate: courts.length ? Math.min(...courts.map((c) => c.hourlyRate)) : null,
    tags: club.tags,
    isFeatured: club.isFeatured,
    externalSourceName: null,
  };
}

function clubListItemDto(club) {
  const card = clubCardDto(club);
  return {
    id: card.id,
    name: card.name,
    cityId: club.cityId,
    cityName: card.cityName,
    coverImageUrl: card.coverImageUrl,
    averageRating: card.averageRating,
    ratingCount: card.ratingCount,
    courtsCount: card.courtsCount,
  };
}

function courtCardDto(court) {
  const club = db.clubs.find((c) => c.id === court.clubId);
  const rating = courtRating(court.id);
  return {
    id: court.id,
    name: court.name,
    clubId: court.clubId,
    clubName: club?.name ?? "",
    cityName: cityById.get(club?.cityId ?? 0)?.name ?? "",
    imageUrl: court.images?.[0]?.imageUrl ?? null,
    hourlyRate: court.hourlyRate,
    averageRating: rating.average,
    ratingCount: rating.count,
    features: court.features,
    isFeatured: court.isFeatured,
    sportType: 1,
    externalSourceName: null,
    externalUrl: null,
  };
}

function clubDetailDto(club) {
  const rating = clubRating(club.id);
  const courts = db.courts
    .filter((c) => c.clubId === club.id && c.isActive)
    .map((c) => ({ id: c.id, name: c.name, hourlyRate: c.hourlyRate, features: c.features }));
  return {
    id: club.id,
    name: club.name,
    description: club.description,
    establishmentYear: club.establishmentYear,
    cityId: club.cityId,
    cityName: cityById.get(club.cityId)?.name ?? "",
    address: club.address,
    phoneNumber: club.phoneNumber,
    latitude: club.latitude,
    longitude: club.longitude,
    averageRating: rating.average,
    ratingCount: rating.count,
    status: club.status,
    images: club.images,
    courts,
    tags: club.tags,
  };
}

function courtManageDto(court) {
  const rating = courtRating(court.id);
  return {
    id: court.id,
    clubId: court.clubId,
    name: court.name,
    description: court.description,
    hourlyRate: court.hourlyRate,
    minimumBookingPayment: court.minimumBookingPayment,
    features: court.features,
    averageRating: rating.average,
    ratingCount: rating.count,
    images: court.images,
  };
}

function courtDetailDto(court) {
  const reviews = db.clubReviews
    .filter((r) => r.courtId === court.id)
    .map((r) => ({
      playerName: fullName(userById(r.userId)),
      playerAvatarUrl: userById(r.userId)?.avatarUrl ?? null,
      rating: r.rating,
      comment: r.comment,
    }));
  return {
    card: courtCardDto(court),
    description: court.description,
    minimumBookingPayment: court.minimumBookingPayment,
    images: court.images,
    reviews,
  };
}

function clubReviewDto(r) {
  const user = userById(r.userId);
  return {
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    reply: r.reply,
    playerName: user ? fullName(user) : "بازیکن فیکسه",
    createdAt: r.createdAt,
  };
}

function bookingDto(b) {
  const court = db.courts.find((c) => c.id === b.courtId);
  const club = db.clubs.find((c) => c.id === court?.clubId);
  const user = userById(b.userId);
  return {
    id: b.id,
    courtId: b.courtId,
    courtName: court?.name ?? "",
    clubId: club?.id ?? 0,
    clubName: club?.name ?? "",
    startTime: b.startTime,
    endTime: b.endTime,
    paymentMode: b.paymentMode,
    status: b.status,
    totalPrice: b.totalPrice,
    minimumRequiredPayment: b.minimumRequiredPayment,
    paidByBooker: b.paidByBooker,
    holdExpiresAt: b.holdExpiresAt,
    confirmedAt: b.confirmedAt,
    matchId: b.matchId,
    bookerName: user ? fullName(user) : "",
    extras: b.extras ?? [],
  };
}

function acceptedParticipants(matchId) {
  return db.participants.filter((p) => p.matchId === matchId && p.status === 2);
}

function matchParticipantDto(p) {
  const user = userById(p.playerProfileId);
  return {
    id: p.id,
    playerProfileId: p.playerProfileId,
    name: user ? fullName(user) : "",
    avatarUrl: user?.avatarUrl ?? null,
    status: p.status,
    joinedAt: p.joinedAt,
  };
}

function openMatchCardDto(m) {
  const accepted = acceptedParticipants(m.id);
  const creator = userById(m.creatorPlayerProfileId);
  const perPlayer = m.costSplitType === 3 ? null : Math.round(m.totalCost / Math.max(1, accepted.length + 1));
  return {
    id: m.id,
    title: m.title,
    startAt: m.preferredStartAt,
    endAt: m.preferredEndAt,
    cityId: m.cityId,
    cityName: m.cityId ? cityById.get(m.cityId)?.name ?? null : null,
    clubId: m.clubId,
    clubName: m.clubId ? db.clubs.find((c) => c.id === m.clubId)?.name ?? null : null,
    capacity: m.maxPlayers,
    acceptedCount: accepted.length + 1,
    freeSpots: Math.max(0, m.maxPlayers - accepted.length - 1),
    pricePerPlayer: perPlayer,
    costSplitType: m.costSplitType,
    minSkillLevel: m.rule?.minSkillLevel ?? null,
    maxSkillLevel: m.rule?.maxSkillLevel ?? null,
    requiredGender: m.rule?.requiredGender ?? null,
    creatorName: creator ? fullName(creator) : "",
    creatorAvatarUrl: creator?.avatarUrl ?? null,
    creatorRating: 4.6,
    participantAvatars: accepted.map((p) => userById(p.playerProfileId)?.avatarUrl).filter(Boolean),
  };
}

function matchListItemDto(m) {
  const creator = userById(m.creatorPlayerProfileId);
  return {
    id: m.id,
    title: m.title,
    cityId: m.cityId,
    clubId: m.clubId,
    preferredStartAt: m.preferredStartAt,
    preferredEndAt: m.preferredEndAt,
    capacity: m.maxPlayers,
    acceptedCount: acceptedParticipants(m.id).length + 1,
    totalCost: m.totalCost,
    costSplitType: m.costSplitType,
    joinMode: m.joinMode,
    creatorName: creator ? fullName(creator) : "",
    minSkillLevel: m.rule?.minSkillLevel ?? null,
    maxSkillLevel: m.rule?.maxSkillLevel ?? null,
    requiredGender: m.rule?.requiredGender ?? null,
  };
}

function matchDetailDto(m) {
  return {
    id: m.id,
    title: m.title,
    description: m.description,
    visibility: m.visibility,
    joinMode: m.joinMode,
    unfilledPolicy: m.unfilledPolicy,
    costSplitType: m.costSplitType,
    totalCost: m.totalCost,
    requiredPlayersCount: m.requiredPlayersCount,
    minPlayers: m.minPlayers,
    maxPlayers: m.maxPlayers,
    capacity: m.maxPlayers,
    status: m.status,
    registrationDeadline: m.registrationDeadline,
    paymentDeadline: m.paymentDeadline,
    preferredStartAt: m.preferredStartAt,
    preferredEndAt: m.preferredEndAt,
    cityId: m.cityId,
    clubId: m.clubId,
    creatorPlayerProfileId: m.creatorPlayerProfileId,
    rule: m.rule,
    participants: db.participants.filter((p) => p.matchId === m.id).map(matchParticipantDto),
  };
}

function playerMiniDto(playerProfileId) {
  const user = userById(playerProfileId);
  return {
    playerProfileId,
    name: user ? fullName(user) : "",
    avatarUrl: user?.avatarUrl ?? null,
    ratingAverage: 4.5,
  };
}

function tournamentCardDto(t) {
  const club = db.clubs.find((c) => c.id === t.clubId);
  const teams = db.tournamentTeams.filter((x) => x.tournamentId === t.id && x.status === 2);
  return {
    id: t.id,
    clubId: t.clubId,
    clubName: club?.name ?? "",
    cityName: cityById.get(club?.cityId ?? 0)?.name ?? "",
    title: t.title,
    bannerUrl: t.bannerUrl,
    format: t.format,
    status: t.status,
    startDate: t.startDate,
    endDate: t.endDate,
    registrationDeadline: t.registrationDeadline,
    entryFee: t.entryFee,
    prizeDescription: t.prizeDescription,
    teamsCount: teams.length,
    maxTeams: t.maxTeams,
    requiredGender: t.requiredGender,
    minSkillLevel: t.minSkillLevel,
    maxSkillLevel: t.maxSkillLevel,
  };
}

function tournamentTeamDto(team) {
  return {
    id: team.id,
    name: team.name,
    status: team.status,
    seed: team.seed,
    finalPlacement: team.finalPlacement,
    player1: playerMiniDto(team.player1Id),
    player2: playerMiniDto(team.player2Id),
  };
}

function tournamentMatchDto(m) {
  const team1 = db.tournamentTeams.find((t) => t.id === m.team1Id);
  const team2 = db.tournamentTeams.find((t) => t.id === m.team2Id);
  return {
    id: m.id,
    round: m.round,
    position: m.position,
    team1Id: m.team1Id,
    team1Name: team1?.name ?? null,
    team2Id: m.team2Id,
    team2Name: team2?.name ?? null,
    winnerTeamId: m.winnerTeamId,
    team1Sets: m.team1Sets,
    team2Sets: m.team2Sets,
    sets: m.sets,
    status: m.status,
    courtId: m.courtId,
    courtName: m.courtId ? db.courts.find((c) => c.id === m.courtId)?.name ?? null : null,
    scheduledStart: m.scheduledStart,
    scheduledEnd: m.scheduledEnd,
  };
}

function tournamentStandings(tournamentId) {
  const teams = db.tournamentTeams.filter((t) => t.tournamentId === tournamentId && t.status === 2);
  const matches = db.tournamentMatches.filter((m) => m.tournamentId === tournamentId && m.status === 3);
  const rows = teams.map((team) => {
    const row = { teamId: team.id, teamName: team.name, played: 0, wins: 0, losses: 0, setsFor: 0, setsAgainst: 0, gamesFor: 0, gamesAgainst: 0, points: 0 };
    for (const m of matches) {
      if (m.team1Id !== team.id && m.team2Id !== team.id) continue;
      row.played++;
      const mine = m.team1Id === team.id ? 1 : 2;
      const mySets = mine === 1 ? m.team1Sets : m.team2Sets;
      const otherSets = mine === 1 ? m.team2Sets : m.team1Sets;
      row.setsFor += mySets;
      row.setsAgainst += otherSets;
      row.gamesFor += m.sets.reduce((a, s) => a + (mine === 1 ? s.team1 : s.team2), 0);
      row.gamesAgainst += m.sets.reduce((a, s) => a + (mine === 1 ? s.team2 : s.team1), 0);
      if (m.winnerTeamId === team.id) { row.wins++; row.points += 2; } else { row.losses++; row.points += 1; }
    }
    return row;
  });
  rows.sort((a, b) => b.points - a.points || b.wins - a.wins || b.setsFor - b.setsFor - (a.setsFor - a.setsAgainst));
  return rows;
}

function tournamentDetailDto(t, ctx) {
  const teams = db.tournamentTeams.filter((x) => x.tournamentId === t.id).map(tournamentTeamDto);
  const myTeam = ctx.auth ? db.tournamentTeams.find((x) => x.tournamentId === t.id && (x.player1Id === ctx.auth.user.id || x.player2Id === ctx.auth.user.id)) : null;
  const club = db.clubs.find((c) => c.id === t.clubId);
  const canManage = ctx.auth && (ctx.auth.role === "Admin" || ctx.auth.role === "SuperAdmin" || (ctx.auth.role === "ClubOwner" && club?.ownerUserId === ctx.auth.user.id));
  return {
    card: tournamentCardDto(t),
    description: t.description,
    cancelReason: t.cancelReason,
    myTeamId: myTeam?.id ?? null,
    canManage,
    teams,
    matches: db.tournamentMatches.filter((m) => m.tournamentId === t.id).map(tournamentMatchDto),
    standings: tournamentStandings(t.id),
  };
}

function coachCardDto(c) {
  return {
    id: c.id,
    name: c.name,
    avatarUrl: c.avatarUrl,
    specialization: c.specialization,
    experienceYears: c.experienceYears,
    hourlyRate: c.hourlyRate,
    averageRating: c.averageRating,
    reviewCount: c.reviewCount,
    totalStudents: c.totalStudents,
    cityName: cityById.get(c.cityId)?.name ?? null,
  };
}

function coachSlotDto(s) {
  return { id: s.id, startAt: s.startAt, endAt: s.endAt };
}

function coachDetailDto(c, ctx) {
  const isStudent = ctx.auth ? db.coachStudents.some((s) => s.coachId === c.id && s.playerProfileId === ctx.auth.user.id) : false;
  const reviews = db.coachReviews
    .filter((r) => r.coachId === c.id)
    .map((r) => ({
      playerName: fullName(userById(r.userId)),
      playerAvatarUrl: userById(r.userId)?.avatarUrl ?? null,
      rating: r.rating,
      comment: r.comment,
    }));
  return {
    card: coachCardDto(c),
    biography: c.biography,
    isStudent,
    slots: db.coachSlots.filter((s) => s.coachId === c.id && s.status === 1).map(coachSlotDto),
    reviews,
  };
}

function coachMeDto(c) {
  return {
    id: c.id,
    experienceYears: c.experienceYears,
    specialization: c.specialization,
    biography: c.biography,
    hourlyRate: c.hourlyRate,
    isVerified: c.isVerified,
    isActive: c.isActive,
    totalStudents: c.totalStudents,
    averageRating: c.averageRating,
    slots: db.coachSlots.filter((s) => s.coachId === c.id && s.status === 1).map(coachSlotDto),
  };
}

function productDto(p) {
  return {
    id: p.id,
    clubId: p.clubId,
    name: p.name,
    description: p.description,
    imageUrl: p.imageUrl,
    category: p.category,
    price: p.price,
    stockQuantity: p.stockQuantity,
  };
}

function orderDto(o) {
  return {
    id: o.id,
    status: o.status,
    totalAmount: o.totalAmount,
    deliveryAddress: o.deliveryAddress,
    createdAt: o.createdAt,
    paidAt: o.paidAt,
    items: o.items,
  };
}

function listingListDto(l) {
  return {
    id: l.id,
    type: l.type,
    title: l.title,
    price: l.price,
    isNegotiable: l.isNegotiable,
    cityId: l.cityId,
    cityName: cityById.get(l.cityId)?.name ?? "",
    mainImageUrl: l.imageUrls?.[0] ?? null,
    publishedAt: l.publishedAt,
  };
}

function listingDetailDto(l) {
  return {
    id: l.id,
    type: l.type,
    status: l.status,
    title: l.title,
    description: l.description,
    price: l.price,
    isNegotiable: l.isNegotiable,
    cityId: l.cityId,
    cityName: cityById.get(l.cityId)?.name ?? "",
    address: l.address,
    latitude: l.latitude,
    longitude: l.longitude,
    areaSquareMeters: l.areaSquareMeters,
    courtsCount: l.courtsCount,
    sharePercent: l.sharePercent,
    sellerName: fullName(userById(l.sellerUserId)),
    imageUrls: l.imageUrls,
    publishedAt: l.publishedAt,
    expiresAt: l.expiresAt,
  };
}

function walletLedgerDto(l) {
  return {
    id: l.id,
    type: l.type,
    direction: l.direction,
    amount: l.amount,
    balanceAfter: l.balanceAfter,
    description: l.description,
    createdAt: l.createdAt,
  };
}

function withdrawalDto(w) {
  return {
    id: w.id,
    amount: w.amount,
    iban: w.iban,
    status: w.status,
    rejectionReason: w.rejectionReason,
    trackingCode: w.trackingCode,
    createdAt: w.createdAt,
    paidAt: w.paidAt,
  };
}

function notificationDto(n) {
  return {
    id: n.id,
    type: n.type,
    typeText: NOTIFICATION_TYPES[n.type] ?? "سیستمی",
    title: n.title,
    body: n.body,
    dataJson: n.dataJson,
    isRead: n.isRead,
    readAt: n.readAt,
    sentAt: n.sentAt,
    createdAt: n.createdAt,
  };
}

function profileDto(user) {
  const city = cityById.get(user.cityId);
  return {
    userId: user.id,
    mobile: user.mobile,
    name: user.name,
    lastName: user.lastName,
    email: user.email,
    gender: user.gender,
    cityId: user.cityId,
    provinceId: city?.provinceId ?? user.provinceId ?? 1,
    playerProfileId: user.id,
    description: user.description,
    avatarUrl: user.avatarUrl,
    skillLevel: user.skillLevel,
    status: user.status,
    dominantHand: user.dominantHand,
    preferredSide: user.preferredSide,
    birthYear: user.birthYear ?? null,
    playingSinceYear: user.playingSinceYear ?? null,
    weeklySessionsGoal: user.weeklySessionsGoal ?? null,
    preferredPlayTimes: user.preferredPlayTimes ?? null,
    competitiveLevel: user.competitiveLevel ?? null,
    budgetLevel: user.budgetLevel ?? null,
    willingToTravelKm: user.willingToTravelKm ?? null,
    completenessPercent: 70,
  };
}

function friendDto(profileId) {
  const user = userById(profileId);
  if (!user) return null;
  return {
    playerProfileId: profileId,
    name: fullName(user),
    avatarUrl: user.avatarUrl,
    skillLevel: user.skillLevel,
  };
}

function rentalOwnerDto(owner) {
  const club = db.clubs.find((c) => c.id === owner.clubId);
  return {
    id: owner.id,
    userId: owner.userId,
    businessName: owner.businessName,
    description: owner.description,
    contactNumber: owner.contactNumber,
    isVerified: owner.isVerified,
    clubId: owner.clubId,
    clubName: club?.name ?? null,
    clubStatus: club?.status ?? null,
  };
}

// آمار بازیکن: از بازی‌های انجام‌شده با نتیجه محاسبه می‌شود
function playerStatsDto(user) {
  const playedRows = [];
  for (const [matchId, result] of db.matchResults) {
    const match = db.matches.find((m) => m.id === matchId);
    const me = result.players.find((p) => p.playerProfileId === user.id);
    if (!me) continue;
    playedRows.push({
      matchId,
      title: match?.title ?? null,
      playedAt: match?.preferredEndAt ?? result.recordedAt,
      won: me.isWinner,
      score: result.sets.map((s) => `${s.teamA}-${s.teamB}`).join("، "),
    });
  }
  // چند بازی تاریخی هم اضافه می‌کنیم تا آمار واقعی‌تر شود
  const history = [
    { matchId: 901, title: "بازی هفتگی شمیران", playedAt: tehranHourIso(-11, 20), won: true, score: "۶-۳، ۶-۲" },
    { matchId: 902, title: "مچ یکشنبه", playedAt: tehranHourIso(-9, 18), won: true, score: "۷-۵، ۶-۴" },
    { matchId: 903, title: "دوئل عصرگاهی", playedAt: tehranHourIso(-7, 16), won: false, score: "۴-۶، ۶-۷" },
    { matchId: 904, title: "بازی باشگاهی", playedAt: tehranHourIso(-5, 19), won: true, score: "۶-۱، ۶-۳" },
    { matchId: 905, title: "مچ پنج‌شنبه", playedAt: tehranHourIso(-3, 17), won: false, score: "۵-۷، ۳-۶" },
  ];
  const all = [...playedRows, ...history];
  const wins = all.filter((r) => r.won).length;
  const played = all.length + 6;
  const winTotal = wins + 4;
  const lossTotal = played - winTotal;
  return {
    played,
    wins: winTotal,
    losses: lossTotal,
    winRate: Math.round((winTotal / played) * 1000) / 10,
    streak: 2,
    recent: all.slice(-5).reverse().map((r) => ({
      matchId: r.matchId,
      title: r.title,
      playedAt: r.playedAt,
      won: r.won,
      score: r.score,
    })),
  };
}

// ------------------------------------------------------------------
// درگاه پرداخت ماک
// ------------------------------------------------------------------

function createGatewayPayment(purpose, refId, amount, userId) {
  const id = nextId("payment");
  const record = {
    id,
    purpose, // booking | match | topup | order
    refId,
    amount,
    userId,
    status: 1, // در انتظار
    authority: `MOCK${purpose}${id}`,
    gateway: "Sandbox",
    trackingCode: null,
    createdAt: nowIso(),
    paidAt: null,
  };
  db.payments.push(record);
  return record;
}

function settleGatewayPayment(record, ok) {
  if (record.status !== 1) return;
  if (!ok) {
    record.status = 3;
    return;
  }
  record.status = 2;
  record.paidAt = nowIso();
  record.trackingCode = crypto.randomBytes(6).toString("hex").toUpperCase();
  if (record.purpose === "booking") {
    const booking = db.bookings.find((b) => b.id === record.refId);
    if (booking && booking.status === 1) {
      booking.paidByBooker += record.amount;
      booking.status = 2;
      booking.confirmedAt = nowIso();
    }
  } else if (record.purpose === "match") {
    // پرداخت سهم مچ؛ در ماک فقط وضعیت پرداخت ثبت می‌شود
  } else if (record.purpose === "topup") {
    const topup = db.topups.find((t) => t.id === record.refId);
    if (topup && topup.status === 1) {
      topup.status = 2;
      const wallet = db.wallets.get(record.userId);
      wallet.balance += record.amount;
      db.ledger.push({
        id: nextId("ledger"),
        userId: record.userId,
        type: 1,
        direction: 1,
        amount: record.amount,
        balanceAfter: wallet.balance,
        description: "شارژ کیف پول از درگاه",
        createdAt: nowIso(),
      });
    }
  } else if (record.purpose === "order") {
    const order = db.orders.find((o) => o.id === record.refId);
    if (order && order.status === 1) {
      order.status = 2;
      order.paidAt = nowIso();
    }
  }
}

function mockPayUrl(purpose, id) {
  // مسیر هم‌مبدأ: مرورگر به پروکسی BFF فرانت می‌رود و آن صفحه‌ی درگاه ماک را از همین سرور می‌گیرد
  return `/api/proxy/mock-pay/${purpose}/${id}`;
}

function resultUrl(purpose, id, success) {
  return `${FRONTEND_RESULT_URL}?purpose=${purpose}&id=${id}&status=${success ? "success" : "failed"}`;
}

// همه‌ی عکس‌های تک‌رنگ ثبت‌شده در داده‌های نمونه با عکس‌های واقعی بانک تصاویر جایگزین می‌شوند
for (const pathname of uploads.keys()) {
  uploads.set(pathname, seedImageFor(pathname));
}

// ------------------------------------------------------------------
// جدول مسیرها
// ------------------------------------------------------------------
// ------------------------------------------------------------------
// جدول مسیرها
// ------------------------------------------------------------------

const routes = [];

/**
 * ثبت مسیر؛ pattern مثل "/api/clubs/:id/courts/:cid"
 * مجوزها: "public" | "auth" | آرایه‌ی نقش‌های مجاز
 */
function route(method, pattern, access, handler) {
  const names = [];
  const regex = new RegExp(
    "^" +
      pattern
        .split("/")
        .map((part) => {
          if (part.startsWith(":")) {
            names.push(part.slice(1));
            return "([^/]+)";
          }
          return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        })
        .join("/") +
      "$",
  );
  routes.push({ method, regex, names, access, handler });
}

// ==================================================================
// سلامت و متادیتا
// ==================================================================

route("GET", "/health", "public", () => ok({ status: "ok", service: "fixeh-mock", time: nowIso() }));

// ==================================================================
// احراز هویت — /api/auth/*
// ==================================================================

function findOrCreatePlayerUser(mobile) {
  let user = db.users.find((u) => u.mobile === mobile);
  if (!user) {
    const id = nextId("user");
    user = {
      id,
      mobile,
      password: "12345678",
      name: "کاربر",
      lastName: mobile.slice(-4),
      gender: 1,
      cityId: 1,
      provinceId: 1,
      roles: ["Player"],
      isActive: true,
      isCoach: false,
      lastLoginAt: nowIso(),
      email: null,
      description: null,
      skillLevel: null,
      status: 1,
      dominantHand: null,
      preferredSide: null,
      avatarUrl: null,
    };
    db.users.push(user);
    db.wallets.set(id, { balance: 0, lockedBalance: 0 });
  }
  return user;
}

route("POST", "/api/auth/login", "public", async (ctx) => {
  const dto = ctx.body ?? {};
  const mobile = String(dto.mobile ?? "").trim();
  const password = String(dto.password ?? "");
  if (!mobile || !password) {
    throw problem(401, "INVALID_CREDENTIALS", "شماره موبایل یا رمز عبور درست نیست.");
  }
  const user = findOrCreatePlayerUser(mobile);
  user.lastLoginAt = nowIso();

  // نقش درخواستی اگر آمده و معتبر است، مستقیم استفاده می‌شود
  if (dto.role && user.roles.includes(dto.role)) {
    return ok(loginResponse(user, dto.role));
  }
  if (user.roles.length > 1) {
    const ticket = `tkt_${user.id}_${crypto.randomBytes(8).toString("hex")}`;
    db.tickets.set(ticket, { userId: user.id, expiresAt: Date.now() + 5 * 60 * 1000 });
    return ok({
      requiresRoleSelection: true,
      ticket,
      accessToken: null,
      expiresAt: null,
      role: null,
      roles: user.roles,
    });
  }
  return ok(loginResponse(user, user.roles[0]));
});

route("POST", "/api/auth/register", "public", async (ctx) => {
  const form = ctx.form ?? { fields: ctx.body ?? {}, files: [] };
  const f = form.fields;
  const mobile = String(f.mobile ?? "").trim();
  const password = String(f.password ?? "");
  const name = String(f.name ?? "").trim();
  const lastName = String(f.lastName ?? "").trim();
  const gender = Number(f.gender ?? 1);
  const cityId = Number(f.cityId ?? 0);

  if (!/^09\d{9}$/.test(mobile)) throw problem(400, "INVALID_MOBILE", "شماره موبایل معتبر نیست.");
  if (db.users.some((u) => u.mobile === mobile)) throw problem(409, "MOBILE_EXISTS", "این شماره قبلاً ثبت‌نام کرده است.");
  if (password.length < 8) throw problem(400, "WEAK_PASSWORD", "رمز عبور باید حداقل ۸ نویسه باشد.");
  if (!name || !lastName) throw problem(400, "INVALID_NAME", "نام و نام‌خانوادگی الزامی است.");
  const city = cityById.get(cityId);
  if (!city) throw problem(400, "INVALID_CITY", "شهر معتبر نیست.");

  const id = nextId("user");
  const user = {
    id,
    mobile,
    password,
    name,
    lastName,
    gender,
    cityId,
    provinceId: city.provinceId,
    roles: ["Player"],
    isActive: true,
    isCoach: false,
    lastLoginAt: nowIso(),
    email: null,
    description: null,
    skillLevel: null,
    status: 1,
    dominantHand: null,
    preferredSide: null,
    avatarUrl: null,
  };
  db.users.push(user);
  db.wallets.set(id, { balance: 0, lockedBalance: 0 });
  return ok(loginResponse(user, "Player"));
});

route("POST", "/api/auth/select-role", "public", async (ctx) => {
  const dto = ctx.body ?? {};
  const ticket = String(dto.ticket ?? "");
  const role = String(dto.role ?? "");
  const entry = db.tickets.get(ticket);
  if (!entry || entry.expiresAt < Date.now()) {
    throw problem(401, "TICKET_INVALID", "بلیت انتخاب نقش معتبر نیست. دوباره وارد شوید.");
  }
  const user = userById(entry.userId);
  if (!user || !user.roles.includes(role)) {
    throw problem(403, "ROLE_NOT_ASSIGNED", "این نقش برای شما تعریف نشده است.");
  }
  db.tickets.delete(ticket);
  return ok(loginResponse(user, role));
});

route("POST", "/api/auth/switch-role", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  const role = String(ctx.body?.role ?? "");
  if (!auth.user.roles.includes(role)) {
    throw problem(403, "ROLE_NOT_ASSIGNED", "این نقش برای شما تعریف نشده است.");
  }
  return ok(loginResponse(auth.user, role));
});

route("GET", "/api/auth/roles", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  return ok({ currentRole: auth.role, roles: auth.user.roles });
});

route("POST", "/api/auth/change-password", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  const current = String(ctx.body?.currentPassword ?? "");
  const newPassword = String(ctx.body?.newPassword ?? "");
  if (!current) throw problem(400, "WRONG_PASSWORD", "رمز فعلی درست نیست.");
  if (newPassword.length < 8) throw problem(400, "WEAK_PASSWORD", "رمز جدید باید حداقل ۸ نویسه باشد.");
  auth.user.password = newPassword;
  return ok(loginResponse(auth.user, auth.role));
});

route("POST", "/api/auth/logout-all", "auth", async () => undefined);

// ==================================================================
// موقعیت مکانی — /api/locations/*
// ==================================================================

route("GET", "/api/locations/provinces", "public", () => ok(db.provinces));

route("GET", "/api/locations/provinces/:provinceId/cities", "public", (ctx) =>
  ok(db.cities.filter((c) => c.provinceId === Number(ctx.params.provinceId))),
);

// ==================================================================
// خانه — /api/home/*
// ==================================================================

route("GET", "/api/home", "public", (ctx) => {
  const count = Math.min(20, Math.max(1, Number(ctx.query.get("count") ?? 10) || 10));
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  const filterClub = (club) => club.status === 3 && (!cityId || club.cityId === cityId);
  const clubs = db.clubs.filter(filterClub);
  const clubIds = new Set(clubs.map((c) => c.id));
  const courts = db.courts.filter((c) => clubIds.has(c.clubId) && c.isActive).slice(0, count);
  const openMatches = db.matches
    .filter((m) => m.status === 2 && m.isActive)
    .filter((m) => !cityId || m.cityId === cityId)
    .slice(0, count)
    .map(openMatchCardDto);
  const tournaments = db.tournaments
    .filter((t) => clubIds.has(t.clubId) && t.status !== 1 && t.status !== 6)
    .slice(0, count)
    .map(tournamentCardDto);
  return ok({
    courts: courts.map(courtCardDto),
    clubs: clubs.slice(0, count).map(clubCardDto),
    openMatches,
    tournaments,
  });
});

route("GET", "/api/home/courts", "public", (ctx) => {
  const count = Math.min(20, Number(ctx.query.get("count") ?? 10) || 10);
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  const ids = new Set(db.clubs.filter((c) => c.status === 3 && (!cityId || c.cityId === cityId)).map((c) => c.id));
  return ok(db.courts.filter((c) => ids.has(c.clubId) && c.isActive).slice(0, count).map(courtCardDto));
});

route("GET", "/api/home/clubs", "public", (ctx) => {
  const count = Math.min(20, Number(ctx.query.get("count") ?? 10) || 10);
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  return ok(db.clubs.filter((c) => c.status === 3 && (!cityId || c.cityId === cityId)).slice(0, count).map(clubCardDto));
});

route("GET", "/api/home/open-matches", "public", (ctx) => {
  const count = Math.min(20, Number(ctx.query.get("count") ?? 10) || 10);
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  return ok(
    db.matches
      .filter((m) => m.status === 2 && m.isActive && (!cityId || m.cityId === cityId))
      .slice(0, count)
      .map(openMatchCardDto),
  );
});

route("GET", "/api/home/slides", "public", () =>
  ok(
    db.slides
      .filter((s) => s.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map(({ id, title, subtitle, imageUrl, linkUrl, buttonText }) => ({ id, title, subtitle, imageUrl, linkUrl, buttonText })),
  ),
);

// ==================================================================
// باشگاه‌ها — /api/clubs/*
// ==================================================================

route("GET", "/api/clubs", "public", (ctx) => {
  const { page, pageSize } = pageParams(ctx.query);
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  const q = (ctx.query.get("q") ?? "").trim();
  const tag = ctx.query.get("tag") ?? "";
  const minRating = ctx.query.get("minRating") ? Number(ctx.query.get("minRating")) : null;
  const sort = ctx.query.get("sort") ?? "rating";
  let rows = db.clubs.filter((c) => c.status === 3);
  if (cityId) rows = rows.filter((c) => c.cityId === cityId);
  if (q) rows = rows.filter((c) => c.name.includes(q));
  if (tag) rows = rows.filter((c) => c.tags.includes(tag));
  if (minRating) rows = rows.filter((c) => clubRating(c.id).average >= minRating);
  if (sort === "name") rows.sort((a, b) => a.name.localeCompare(b.name, "fa"));
  else if (sort === "newest") rows.sort((a, b) => b.establishmentYear - a.establishmentYear);
  else rows.sort((a, b) => clubRating(b.id).average - clubRating(a.id).average);
  return ok(paged(slicePage(rows, page, pageSize).map(clubListItemDto), page, pageSize, rows.length));
});

route("GET", "/api/clubs/:id", "public", (ctx) => {
  const club = db.clubs.find((c) => c.id === Number(ctx.params.id));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  return ok(clubDetailDto(club));
});

route("POST", "/api/clubs", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  const auth = requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const owner = db.rentalOwners.find((r) => r.userId === auth.user.id);
  if (!owner?.isVerified) throw problem(403, "OWNER_NOT_VERIFIED", "ابتدا باید درخواست اجاره‌دهندگی شما توسط ادمین تأیید شود.");
  if (db.clubs.some((c) => c.ownerUserId === auth.user.id && c.status !== 6)) {
    throw problem(409, "CLUB_ALREADY_EXISTS", "برای این حساب قبلاً باشگاه ثبت شده است.");
  }
  const dto = ctx.body ?? {};
  const city = cityById.get(Number(dto.cityId));
  if (!city) throw problem(400, "INVALID_CITY", "شهر معتبر نیست.");
  const id = nextId("club");
  const club = {
    id,
    name: String(dto.name ?? "").trim(),
    description: dto.description ?? null,
    establishmentYear: Number(dto.establishmentYear ?? 1400),
    cityId: city.id,
    address: dto.address ?? null,
    phoneNumber: dto.phoneNumber ?? null,
    latitude: dto.latitude ?? null,
    longitude: dto.longitude ?? null,
    status: 1,
    ownerUserId: auth.user.id,
    isActive: true,
    isFeatured: false,
    tags: dto.tags ?? [],
    images: (dto.imageUrls ?? []).map((url, i) => ({ imageUrl: url, isMain: i === 0, displayOrder: i })),
  };
  db.clubs.push(club);
  return created(clubDetailDto(club));
});

route("PUT", "/api/clubs/:id", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  const auth = requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const club = db.clubs.find((c) => c.id === Number(ctx.params.id));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  if (club.ownerUserId !== auth.user.id && auth.role !== "Admin" && auth.role !== "SuperAdmin") {
    throw problem(403, "FORBIDDEN", "این باشگاه متعلق به شما نیست.");
  }
  const dto = ctx.body ?? {};
  if (dto.cityId !== undefined) {
    const city = cityById.get(Number(dto.cityId));
    if (!city) throw problem(400, "INVALID_CITY", "شهر معتبر نیست.");
    club.cityId = city.id;
  }
  for (const key of ["name", "description", "establishmentYear", "address", "phoneNumber", "latitude", "longitude", "tags"]) {
    if (dto[key] !== undefined) club[key] = dto[key];
  }
  if (dto.imageUrls !== undefined) {
    club.images = (dto.imageUrls ?? []).map((url, i) => ({ imageUrl: url, isMain: i === 0, displayOrder: i }));
  }
  return undefined; // 204
});

route("POST", "/api/clubs/:id/submit", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  const auth = requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const club = db.clubs.find((c) => c.id === Number(ctx.params.id));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  if (club.ownerUserId !== auth.user.id && auth.role !== "Admin" && auth.role !== "SuperAdmin") {
    throw problem(403, "FORBIDDEN", "این باشگاه متعلق به شما نیست.");
  }
  if (!club.description || !club.images?.length) throw problem(400, "INCOMPLETE_CLUB", "توضیحات و حداقل یک عکس لازم است.");
  if (!db.courts.some((c) => c.clubId === club.id && c.isActive)) throw problem(400, "NO_COURT", "حداقل یک زمین باید ثبت شود.");
  club.status = 2;
  return undefined; // 204
});

route("DELETE", "/api/clubs/:id", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  const auth = requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const club = db.clubs.find((c) => c.id === Number(ctx.params.id));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  if (club.ownerUserId !== auth.user.id && auth.role !== "Admin" && auth.role !== "SuperAdmin") {
    throw problem(403, "FORBIDDEN", "این باشگاه متعلق به شما نیست.");
  }
  club.status = 6;
  return undefined; // 204 (بایگانی)
});

route("POST", "/api/clubs/:id/approve", ["Admin", "SuperAdmin"], (ctx) => {
  const club = db.clubs.find((c) => c.id === Number(ctx.params.id));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  club.status = 3;
  return undefined;
});

route("POST", "/api/clubs/:id/reject", ["Admin", "SuperAdmin"], (ctx) => {
  const club = db.clubs.find((c) => c.id === Number(ctx.params.id));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  club.status = 4;
  return undefined;
});

route("POST", "/api/clubs/:id/suspend", ["Admin", "SuperAdmin"], (ctx) => {
  const club = db.clubs.find((c) => c.id === Number(ctx.params.id));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  club.status = 5;
  return undefined;
});

// غرفه‌ی باشگاه (صفحه‌ی عمومی)
route("GET", "/api/clubs/:clubId/storefront", "public", (ctx) => {
  const club = db.clubs.find((c) => c.id === Number(ctx.params.clubId));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  const rating = clubRating(club.id);
  const owner = db.rentalOwners.find((r) => r.clubId === club.id);
  const header = {
    id: club.id,
    name: club.name,
    description: club.description,
    establishmentYear: club.establishmentYear,
    cityId: club.cityId,
    cityName: cityById.get(club.cityId)?.name ?? "",
    address: club.address,
    phoneNumber: club.phoneNumber,
    latitude: club.latitude,
    longitude: club.longitude,
    averageRating: rating.average,
    ratingCount: rating.count,
    ownerBusinessName: owner?.businessName ?? null,
    status: club.status,
    images: club.images,
    tags: club.tags,
    externalSourceName: null,
    externalUrl: null,
  };
  const courts = db.courts.filter((c) => c.clubId === club.id && c.isActive).map(courtCardDto);
  const tournaments = db.tournaments.filter((t) => t.clubId === club.id && t.status !== 1 && t.status !== 6).map(tournamentCardDto);
  const openMatches = db.matches
    .filter((m) => m.clubId === club.id && m.status === 2 && m.isActive)
    .map(openMatchCardDto);
  const reviews = db.clubReviews
    .filter((r) => r.clubId === club.id)
    .map((r) => ({
      playerName: fullName(userById(r.userId)),
      playerAvatarUrl: userById(r.userId)?.avatarUrl ?? null,
      rating: r.rating,
      comment: r.comment,
    }));
  return ok({ club: header, courts, tournaments, openMatches, reviews });
});

// زمین‌های باشگاه (مدیریت)
route("GET", "/api/clubs/:clubId/courts", "public", (ctx) =>
  ok(db.courts.filter((c) => c.clubId === Number(ctx.params.clubId) && c.isActive).map(courtManageDto)),
);

route("POST", "/api/clubs/:clubId/courts", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const dto = ctx.body ?? {};
  const id = nextId("court");
  const court = {
    id,
    clubId: Number(ctx.params.clubId),
    name: String(dto.name ?? "زمین جدید").trim(),
    description: dto.description ?? null,
    hourlyRate: Number(dto.hourlyRate ?? 300000),
    minimumBookingPayment: Number(dto.minimumBookingPayment ?? 50000),
    features: dto.features ?? [],
    isActive: true,
    isFeatured: false,
    images: (dto.imageUrls ?? []).map((url, i) => ({ imageUrl: url, isMain: i === 0, displayOrder: i })),
  };
  db.courts.push(court);
  return created(courtManageDto(court));
});

route("PUT", "/api/clubs/:clubId/courts/:id", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const court = db.courts.find((c) => c.id === Number(ctx.params.id));
  if (!court || court.clubId !== Number(ctx.params.clubId)) throw problem(404, "NOT_FOUND", "زمین پیدا نشد.");
  const dto = ctx.body ?? {};
  for (const key of ["name", "description", "hourlyRate", "minimumBookingPayment", "features"]) {
    if (dto[key] !== undefined) court[key] = dto[key];
  }
  if (dto.imageUrls !== undefined) {
    court.images = (dto.imageUrls ?? []).map((url, i) => ({ imageUrl: url, isMain: i === 0, displayOrder: i }));
  }
  return undefined; // 204
});

route("DELETE", "/api/clubs/:clubId/courts/:id", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const court = db.courts.find((c) => c.id === Number(ctx.params.id));
  if (!court || court.clubId !== Number(ctx.params.clubId)) throw problem(404, "NOT_FOUND", "زمین پیدا نشد.");
  court.isActive = false;
  return undefined; // 204 (غیرفعال‌سازی)
});

// امکانات پیوستنی باشگاه
route("GET", "/api/clubs/:clubId/extras", "public", (ctx) => {
  const all = ctx.query.get("all") === "true";
  let rows = db.extras.filter((e) => e.clubId === Number(ctx.params.clubId));
  if (!all) rows = rows.filter((e) => e.isActive);
  return ok(rows.map((e) => ({ id: e.id, name: e.name, description: e.description, pricingType: e.pricingType, price: e.price, isActive: e.isActive })));
});

route("POST", "/api/clubs/:clubId/extras", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const dto = ctx.body ?? {};
  const extra = {
    id: nextId("extra"),
    clubId: Number(ctx.params.clubId),
    name: String(dto.name ?? "").trim(),
    description: dto.description ?? null,
    pricingType: Number(dto.pricingType ?? 1),
    price: Number(dto.price ?? 0),
    isActive: true,
  };
  db.extras.push(extra);
  return ok({ id: extra.id, name: extra.name, description: extra.description, pricingType: extra.pricingType, price: extra.price, isActive: extra.isActive });
});

route("PUT", "/api/clubs/:clubId/extras/:id", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const extra = db.extras.find((e) => e.id === Number(ctx.params.id) && e.clubId === Number(ctx.params.clubId));
  if (!extra) throw problem(404, "NOT_FOUND", "امکانات پیدا نشد.");
  Object.assign(extra, {
    name: ctx.body?.name ?? extra.name,
    description: ctx.body?.description ?? extra.description,
    pricingType: ctx.body?.pricingType ?? extra.pricingType,
    price: ctx.body?.price ?? extra.price,
  });
  return undefined;
});

route("DELETE", "/api/clubs/:clubId/extras/:id", ["ClubOwner", "Admin", "SuperAdmin"], async (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const idx = db.extras.findIndex((e) => e.id === Number(ctx.params.id) && e.clubId === Number(ctx.params.clubId));
  if (idx === -1) throw problem(404, "NOT_FOUND", "امکانات پیدا نشد.");
  db.extras.splice(idx, 1);
  return undefined;
});

// نظرات باشگاه
route("GET", "/api/clubs/:clubId/reviews", "public", (ctx) => {
  const { page, pageSize } = pageParams(ctx.query);
  const rows = db.clubReviews.filter((r) => r.clubId === Number(ctx.params.clubId));
  const avg = rows.length ? rows.reduce((a, r) => a + r.rating, 0) / rows.length : 0;
  return ok({
    summary: { average: Math.round(avg * 10) / 10, count: rows.length },
    items: slicePage(rows, page, pageSize).map(clubReviewDto),
    total: rows.length,
    page,
    pageSize,
  });
});

route("POST", "/api/clubs/:clubId/reviews", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  db.clubReviews.push({
    id: nextId("review"),
    clubId: Number(ctx.params.clubId),
    courtId: null,
    userId: auth.user.id,
    rating: Math.min(5, Math.max(1, Number(ctx.body?.rating ?? 5))),
    comment: ctx.body?.comment ?? null,
    reply: null,
    createdAt: nowIso(),
  });
  return undefined; // 204
});

route("POST", "/api/clubs/:clubId/reviews/:reviewId/reply", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  const review = db.clubReviews.find((r) => r.id === Number(ctx.params.reviewId));
  if (!review) throw problem(404, "NOT_FOUND", "نظر پیدا نشد.");
  review.reply = ctx.body?.reply ?? null;
  return undefined;
});

route("GET", "/api/courts/:courtId/reviews", "public", (ctx) => {
  const { page, pageSize } = pageParams(ctx.query);
  const rows = db.clubReviews.filter((r) => r.courtId === Number(ctx.params.courtId));
  const avg = rows.length ? rows.reduce((a, r) => a + r.rating, 0) / rows.length : 0;
  return ok({
    summary: { average: Math.round(avg * 10) / 10, count: rows.length },
    items: slicePage(rows, page, pageSize).map(clubReviewDto),
    total: rows.length,
    page,
    pageSize,
  });
});

route("POST", "/api/courts/:courtId/reviews", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  const court = db.courts.find((c) => c.id === Number(ctx.params.courtId));
  if (!court) throw problem(404, "NOT_FOUND", "زمین پیدا نشد.");
  db.clubReviews.push({
    id: nextId("review"),
    clubId: court.clubId,
    courtId: court.id,
    userId: auth.user.id,
    rating: Math.min(5, Math.max(1, Number(ctx.body?.rating ?? 5))),
    comment: ctx.body?.comment ?? null,
    reply: null,
    createdAt: nowIso(),
  });
  return undefined; // 204
});

route("POST", "/api/courts/:courtId/reviews/:reviewId/reply", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  const review = db.clubReviews.find((r) => r.id === Number(ctx.params.reviewId));
  if (!review) throw problem(404, "NOT_FOUND", "نظر پیدا نشد.");
  review.reply = ctx.body?.reply ?? null;
  return undefined;
});

// ==================================================================
// زمین‌های عمومی و اسلات‌ها — /api/courts/*
// ==================================================================

route("GET", "/api/courts/:courtId", "public", (ctx) => {
  const court = db.courts.find((c) => c.id === Number(ctx.params.courtId));
  if (!court || !court.isActive) throw problem(404, "NOT_FOUND", "زمین پیدا نشد.");
  return ok(courtDetailDto(court));
});

route("GET", "/api/courts/:courtId/availability", "public", (ctx) => {
  const court = db.courts.find((c) => c.id === Number(ctx.params.courtId));
  if (!court) throw problem(404, "NOT_FOUND", "زمین پیدا نشد.");
  const date = ctx.query.get("date") ?? tehranDateKey();
  return ok(slotsForDate(court, date.slice(0, 10)));
});

route("GET", "/api/courts/:courtId/availability/summary", "public", (ctx) => {
  const court = db.courts.find((c) => c.id === Number(ctx.params.courtId));
  if (!court) throw problem(404, "NOT_FOUND", "زمین پیدا نشد.");
  const from = (ctx.query.get("from") ?? tehranDateKey()).slice(0, 10);
  const days = Math.min(30, Math.max(1, Number(ctx.query.get("days") ?? 7) || 7));
  const result = [];
  for (let i = 0; i < days; i++) {
    const dateKey = new Date(Date.parse(`${from}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10);
    const slots = slotsForDate(court, dateKey);
    const free = slots.filter((s) => s.available);
    result.push({
      date: `${dateKey}T00:00:00Z`,
      freeSlots: free.length,
      minPrice: free.length ? Math.min(...free.map((s) => s.price)) : null,
    });
  }
  return ok(result);
});

// ==================================================================
// رزروها — /api/bookings/*
// ==================================================================

route("POST", "/api/bookings", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  const dto = ctx.body ?? {};
  const court = db.courts.find((c) => c.id === Number(dto.courtId));
  if (!court || !court.isActive) throw problem(404, "NOT_FOUND", "زمین پیدا نشد.");
  const startTime = String(dto.startTime ?? "");
  const startMs = Date.parse(startTime);
  if (!startMs) throw problem(400, "INVALID_START", "زمان شروع معتبر نیست.");
  if (startMs <= Date.now()) throw problem(409, "SLOT_UNAVAILABLE", "این ساعت در گذشته است.");
  // ساعت تهران معادل اسلات انتخابی (اسلات‌های ماک دقیقه‌ی ۳۰ زولو = رأس ساعت تهران)
  const tehranMs = startMs + TEHRAN_OFFSET_MS;
  const dateKey = new Date(tehranMs).toISOString().slice(0, 10);
  const hour = Number(new Date(tehranMs).toISOString().slice(11, 13));
  if (!slotFree(court.id, dateKey, hour)) {
    throw problem(409, "SLOT_UNAVAILABLE", "این ساعت قبلاً رزرو شده است.");
  }
  if (db.bookings.some((b) => b.courtId === court.id && b.startTime === startTime && [1, 2, 3, 4].includes(b.status))) {
    throw problem(409, "SLOT_UNAVAILABLE", "این ساعت قبلاً رزرو شده است.");
  }
  const price = slotPrice(court.hourlyRate, hour);
  const minimum = court.minimumBookingPayment > 0 ? Math.min(court.minimumBookingPayment, price) : price;
  const id = nextId("booking");
  const booking = {
    id,
    courtId: court.id,
    userId: auth.user.id,
    paymentMode: Number(dto.paymentMode ?? 1),
    status: 1,
    startTime,
    endTime: new Date(startMs + 3600000).toISOString(),
    totalPrice: price,
    minimumRequiredPayment: minimum,
    paidByBooker: 0,
    holdExpiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    confirmedAt: null,
    matchId: dto.matchId ?? null,
    extras: (dto.extras ?? []).map((e) => {
      const extra = db.extras.find((x) => x.id === Number(e.extraId));
      const qty = Math.max(1, Number(e.quantity ?? 1));
      return { name: extra?.name ?? "امکانات", quantity: qty, totalPrice: (extra?.price ?? 0) * qty };
    }),
    createdAt: nowIso(),
    isActive: true,
  };
  db.bookings.push(booking);
  return created(bookingDto(booking));
});

route("GET", "/api/bookings/mine", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  return ok(db.bookings.filter((b) => b.userId === auth.user.id).map(bookingDto));
});

route("GET", "/api/bookings/:id", "auth", (ctx) => {
  requireAuth(ctx);
  const booking = db.bookings.find((b) => b.id === Number(ctx.params.id));
  if (!booking) throw problem(404, "NOT_FOUND", "رزرو پیدا نشد.");
  return ok(bookingDto(booking));
});

route("POST", "/api/bookings/:id/pay", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  const booking = db.bookings.find((b) => b.id === Number(ctx.params.id));
  if (!booking) throw problem(404, "NOT_FOUND", "رزرو پیدا نشد.");
  if (booking.userId !== auth.user.id) throw problem(403, "FORBIDDEN", "این رزرو متعلق به شما نیست.");
  if (booking.status !== 1) throw problem(409, "INVALID_STATE", "این رزرو قابل پرداخت نیست.");

  const method = Number(ctx.body?.method ?? 2); // پیش‌فرض درگاه
  const need = Math.max(0, booking.minimumRequiredPayment - booking.paidByBooker);

  if (method === 1) {
    // پرداخت از کیف پول
    const wallet = db.wallets.get(auth.user.id);
    if (wallet.balance < need) throw problem(402, "INSUFFICIENT_BALANCE", "موجودی کیف پول کافی نیست.");
    wallet.balance -= need;
    booking.paidByBooker += need;
    booking.status = 2;
    booking.confirmedAt = nowIso();
    db.ledger.push({
      id: nextId("ledger"),
      userId: auth.user.id,
      type: 2,
      direction: 2,
      amount: need,
      balanceAfter: wallet.balance,
      description: `پرداخت رزرو ${booking.id}`,
      createdAt: nowIso(),
    });
    return ok({ status: "Paid", paidNow: need, remainingForGateway: 0, redirectUrl: null, paymentId: null });
  }

  if (method === 3) {
    // ترکیبی: تا سقف موجودی از کیف پول، بقیه درگاه
    const wallet = db.wallets.get(auth.user.id);
    const fromWallet = Math.min(wallet.balance, need);
    if (fromWallet > 0) {
      wallet.balance -= fromWallet;
      booking.paidByBooker += fromWallet;
      db.ledger.push({
        id: nextId("ledger"),
        userId: auth.user.id,
        type: 2,
        direction: 2,
        amount: fromWallet,
        balanceAfter: wallet.balance,
        description: `پرداخت رزرو ${booking.id} از کیف پول`,
        createdAt: nowIso(),
      });
    }
    const rest = need - fromWallet;
    if (rest <= 0) {
      booking.status = 2;
      booking.confirmedAt = nowIso();
      return ok({ status: "Paid", paidNow: need, remainingForGateway: 0, redirectUrl: null, paymentId: null });
    }
    const payment = createGatewayPayment("booking", booking.id, rest, auth.user.id);
    return ok({ status: "Redirect", paidNow: fromWallet, remainingForGateway: rest, redirectUrl: mockPayUrl("booking", payment.id), paymentId: payment.id });
  }

  // درگاه
  if (need <= 0) {
    booking.status = 2;
    booking.confirmedAt = nowIso();
    return ok({ status: "Paid", paidNow: 0, remainingForGateway: 0, redirectUrl: null, paymentId: null });
  }
  const payment = createGatewayPayment("booking", booking.id, need, auth.user.id);
  return ok({ status: "Redirect", paidNow: 0, remainingForGateway: need, redirectUrl: mockPayUrl("booking", payment.id), paymentId: payment.id });
});

route("POST", "/api/bookings/:id/cancel", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const booking = db.bookings.find((b) => b.id === Number(ctx.params.id));
  if (!booking) throw problem(404, "NOT_FOUND", "رزرو پیدا نشد.");
  if (booking.userId !== auth.user.id) throw problem(403, "FORBIDDEN", "این رزرو متعلق به شما نیست.");
  if (![1, 2].includes(booking.status)) throw problem(409, "INVALID_STATE", "این رزرو قابل لغو نیست.");
  const refunded = booking.paidByBooker;
  if (refunded > 0) {
    const wallet = db.wallets.get(auth.user.id);
    wallet.balance += refunded;
    db.ledger.push({
      id: nextId("ledger"),
      userId: auth.user.id,
      type: 3,
      direction: 1,
      amount: refunded,
      balanceAfter: wallet.balance,
      description: `بازگشت وجه لغو رزرو ${booking.id}`,
      createdAt: nowIso(),
    });
  }
  booking.status = 5;
  return ok({ refunded });
});

// رزروهای باشگاه (پنل مالک)
route("GET", "/api/bookings/club/:clubId", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const clubId = Number(ctx.params.clubId);
  const from = ctx.query.get("from");
  const to = ctx.query.get("to");
  const status = ctx.query.get("status");
  const courtIds = new Set(db.courts.filter((c) => c.clubId === clubId).map((c) => c.id));
  let rows = db.bookings.filter((b) => courtIds.has(b.courtId));
  if (from) rows = rows.filter((b) => Date.parse(b.startTime) >= Date.parse(`${from}T00:00:00Z`) - 3.5 * 3600000);
  if (to) rows = rows.filter((b) => Date.parse(b.startTime) < Date.parse(`${to}T00:00:00Z`) - 3.5 * 3600000);
  if (status) rows = rows.filter((b) => b.status === Number(status));
  return ok(rows.map(bookingDto));
});

route("POST", "/api/bookings/:id/club-cancel", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const booking = db.bookings.find((b) => b.id === Number(ctx.params.id));
  if (!booking) throw problem(404, "NOT_FOUND", "رزرو پیدا نشد.");
  const refunded = booking.paidByBooker;
  if (refunded > 0) {
    const wallet = db.wallets.get(booking.userId);
    wallet.balance += refunded;
    db.ledger.push({
      id: nextId("ledger"),
      userId: booking.userId,
      type: 3,
      direction: 1,
      amount: refunded,
      balanceAfter: wallet.balance,
      description: `بازگشت وجه لغو رزرو ${booking.id} توسط باشگاه`,
      createdAt: nowIso(),
    });
  }
  booking.status = 6;
  return ok({ refunded });
});

route("POST", "/api/bookings/:id/check-in", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const booking = db.bookings.find((b) => b.id === Number(ctx.params.id));
  if (!booking) throw problem(404, "NOT_FOUND", "رزرو پیدا نشد.");
  if (booking.status !== 2) throw problem(409, "INVALID_STATE", "فقط رزرو تأییدشده قابل چک‌این است.");
  booking.status = 3;
  return undefined; // 204
});

// ==================================================================
// کیف پول — /api/wallet/*
// ==================================================================

route("GET", "/api/wallet", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const wallet = db.wallets.get(auth.user.id) ?? { balance: 0, lockedBalance: 0 };
  return ok({ balance: wallet.balance, lockedBalance: wallet.lockedBalance });
});

route("GET", "/api/wallet/ledger", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const rows = db.ledger.filter((l) => l.userId === auth.user.id).slice().reverse();
  return ok(paged(slicePage(rows, page, pageSize).map(walletLedgerDto), page, pageSize, rows.length));
});

route("POST", "/api/wallet/topup", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const amount = Number(ctx.body?.amount ?? 0);
  if (!Number.isInteger(amount) || amount < 10000 || amount > 50000000) {
    throw problem(400, "INVALID_AMOUNT", "مبلغ شارژ باید بین ۱۰٬۰۰۰ و ۵۰٬۰۰۰٬۰۰۰ تومان باشد.");
  }
  const topup = {
    id: nextId("topup"),
    userId: auth.user.id,
    amount,
    status: 1,
    createdAt: nowIso(),
  };
  db.topups.push(topup);
  return ok({ topUpId: topup.id, redirectUrl: mockPayUrl("topup", topup.id) });
});

route("POST", "/api/wallet/withdrawals", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const amount = Number(ctx.body?.amount ?? 0);
  if (!Number.isInteger(amount) || amount < 50000 || amount > 50000000) {
    throw problem(400, "INVALID_AMOUNT", "مبلغ برداشت باید بین ۵۰٬۰۰۰ و ۵۰٬۰۰۰٬۰۰۰ تومان باشد.");
  }
  const wallet = db.wallets.get(auth.user.id);
  if (wallet.balance < amount) throw problem(402, "INSUFFICIENT_BALANCE", "موجودی کافی نیست.");
  const withdrawal = {
    id: nextId("withdrawal"),
    userId: auth.user.id,
    amount,
    iban: "IR120000000000123456789012", // ماک: شماره شبا نمونه
    status: 1,
    rejectionReason: null,
    trackingCode: null,
    createdAt: nowIso(),
    paidAt: null,
  };
  db.withdrawals.push(withdrawal);
  return created(withdrawalDto(withdrawal));
});

route("GET", "/api/wallet/withdrawals", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  return ok(db.withdrawals.filter((w) => w.userId === auth.user.id).map(withdrawalDto));
});

route("GET", "/api/wallet/withdrawals/pending", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  return ok(db.withdrawals.filter((w) => w.status === 1).map(withdrawalDto));
});

route("POST", "/api/wallet/withdrawals/:id/approve", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const w = db.withdrawals.find((x) => x.id === Number(ctx.params.id));
  if (!w) throw problem(404, "NOT_FOUND", "درخواست برداشت پیدا نشد.");
  if (w.status !== 1) throw problem(409, "INVALID_STATE", "این درخواست قابل تأیید نیست.");
  w.status = 2;
  const wallet = db.wallets.get(w.userId);
  wallet.balance = Math.max(0, wallet.balance - w.amount);
  db.ledger.push({
    id: nextId("ledger"),
    userId: w.userId,
    type: 4,
    direction: 2,
    amount: w.amount,
    balanceAfter: wallet.balance,
    description: "برداشت از کیف پول",
    createdAt: nowIso(),
  });
  return undefined; // 204
});

route("POST", "/api/wallet/withdrawals/:id/paid", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const w = db.withdrawals.find((x) => x.id === Number(ctx.params.id));
  if (!w) throw problem(404, "NOT_FOUND", "درخواست برداشت پیدا نشد.");
  w.status = 4;
  w.paidAt = nowIso();
  w.trackingCode = String(ctx.body?.trackingCode ?? crypto.randomBytes(6).toString("hex").toUpperCase());
  return undefined; // 204
});

route("POST", "/api/wallet/withdrawals/:id/reject", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const w = db.withdrawals.find((x) => x.id === Number(ctx.params.id));
  if (!w) throw problem(404, "NOT_FOUND", "درخواست برداشت پیدا نشد.");
  if (w.status === 4) throw problem(409, "INVALID_STATE", "این درخواست واریز شده است.");
  w.status = 3;
  w.rejectionReason = String(ctx.body?.reason ?? "درخواست رد شد.");
  return undefined; // 204
});

// ==================================================================
// بازی‌ها (مچ) — /api/matches/*
// ==================================================================

route("GET", "/api/matches", "public", (ctx) => {
  const { page, pageSize } = pageParams(ctx.query);
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  const onlyFree = ctx.query.get("onlyWithFreeSpots") !== "false";
  let rows = db.matches.filter((m) => m.isActive && m.visibility === 1);
  if (cityId) rows = rows.filter((m) => m.cityId === cityId);
  if (onlyFree) rows = rows.filter((m) => m.status === 2);
  return ok(paged(slicePage(rows, page, pageSize).map(matchListItemDto), page, pageSize, rows.length));
});

route("GET", "/api/matches/mine", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const rows = db.matches.filter(
    (m) => m.creatorPlayerProfileId === auth.user.id || db.participants.some((p) => p.matchId === m.id && p.playerProfileId === auth.user.id),
  );
  return ok(rows.map(matchListItemDto));
});

route("GET", "/api/matches/:id", "auth", (ctx) => {
  requireAuth(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  return ok(matchDetailDto(match));
});

route("POST", "/api/matches", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  const dto = ctx.body ?? {};
  if (!dto.title) throw problem(400, "INVALID_TITLE", "عنوان بازی لازم است.");
  if (dto.minPlayers > dto.maxPlayers) throw problem(400, "INVALID_PLAYERS", "حداقل بازیکن نمی‌تواند از حداکثر بیشتر باشد.");
  const id = nextId("match");
  const match = {
    id,
    title: String(dto.title),
    description: dto.description ?? null,
    visibility: Number(dto.visibility ?? 1),
    joinMode: Number(dto.joinMode ?? 1),
    unfilledPolicy: Number(dto.unfilledPolicy ?? 1),
    costSplitType: Number(dto.costSplitType ?? 1),
    totalCost: Number(dto.totalCost ?? 0),
    requiredPlayersCount: Number(dto.requiredPlayersCount ?? 3),
    minPlayers: Number(dto.minPlayers ?? 2),
    maxPlayers: Number(dto.maxPlayers ?? 4),
    registrationDeadline: dto.registrationDeadline ?? null,
    paymentDeadline: dto.paymentDeadline ?? null,
    preferredStartAt: dto.preferredStartAt ?? null,
    preferredEndAt: dto.preferredEndAt ?? null,
    cityId: dto.cityId ?? null,
    clubId: dto.clubId ?? null,
    creatorPlayerProfileId: auth.user.id,
    status: 2,
    isActive: true,
    rule: dto.rule ?? null,
    createdAt: nowIso(),
  };
  db.matches.push(match);
  db.participants.push({
    id: nextId("participant"),
    matchId: id,
    playerProfileId: auth.user.id,
    status: 2,
    joinedAt: nowIso(),
    shareAmount: null,
    paidAmount: 0,
  });
  return created(matchDetailDto(match));
});

route("PUT", "/api/matches/:id", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  if (match.creatorPlayerProfileId !== auth.user.id) throw problem(403, "FORBIDDEN", "فقط سازنده می‌تواند بازی را ویرایش کند.");
  Object.assign(match, {
    title: ctx.body?.title ?? match.title,
    description: ctx.body?.description ?? match.description,
    totalCost: ctx.body?.totalCost ?? match.totalCost,
    maxPlayers: ctx.body?.maxPlayers ?? match.maxPlayers,
    preferredStartAt: ctx.body?.preferredStartAt ?? match.preferredStartAt,
    preferredEndAt: ctx.body?.preferredEndAt ?? match.preferredEndAt,
  });
  return undefined; // 204
});

route("POST", "/api/matches/:id/cancel", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  if (match.creatorPlayerProfileId !== auth.user.id) throw problem(403, "FORBIDDEN", "فقط سازنده می‌تواند بازی را لغو کند.");
  match.status = 8;
  match.isActive = false;
  return undefined; // 204
});

route("POST", "/api/matches/:id/join", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  if (match.creatorPlayerProfileId === auth.user.id) throw problem(409, "ALREADY_PARTICIPANT", "شما سازنده این بازی هستید.");
  const existing = db.participants.find((p) => p.matchId === match.id && p.playerProfileId === auth.user.id);
  if (existing && existing.status === 2) throw problem(409, "ALREADY_PARTICIPANT", "شما قبلاً در این بازی ثبت‌نام کرده‌اید.");
  if (existing) {
    existing.status = 2;
    return ok({ status: existing.status });
  }
  const participant = {
    id: nextId("participant"),
    matchId: match.id,
    playerProfileId: auth.user.id,
    status: 2,
    joinedAt: nowIso(),
    shareAmount: null,
    paidAmount: 0,
  };
  db.participants.push(participant);
  return ok({ status: participant.status });
});

route("POST", "/api/matches/:id/leave", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  if (match.creatorPlayerProfileId === auth.user.id) throw problem(400, "CREATOR_CANNOT_LEAVE", "سازنده باید بازی را لغو کند.");
  const participant = db.participants.find((p) => p.matchId === match.id && p.playerProfileId === auth.user.id);
  if (!participant) throw problem(404, "NOT_PARTICIPANT", "شما در این بازی نیستید.");
  participant.status = 5;
  return undefined; // 204
});

route("POST", "/api/matches/:id/participants/:participantId/respond", "auth", (ctx) => {
  requireAuth(ctx);
  const participant = db.participants.find((p) => p.id === Number(ctx.params.participantId));
  if (!participant) throw problem(404, "NOT_FOUND", "درخواست پیدا نشد.");
  participant.status = ctx.body?.accept ? 2 : 3;
  return undefined; // 204
});

route("POST", "/api/matches/:id/invites", "auth", (ctx) => {
  requireAuth(ctx);
  const invite = {
    id: nextId("invite"),
    matchId: Number(ctx.params.id),
    token: crypto.randomBytes(8).toString("hex"),
    invitedPlayerProfileId: ctx.body?.invitedPlayerProfileId ?? null,
    expiresAt: ctx.body?.expiresAt ?? null,
    maxUses: ctx.body?.maxUses ?? 1,
    uses: 0,
    status: 1,
    createdAt: nowIso(),
  };
  return ok({ inviteId: invite.id, token: invite.token });
});

route("DELETE", "/api/matches/:id/invites/:inviteId", "auth", (ctx) => {
  requireAuth(ctx);
  return undefined; // 204
});

route("POST", "/api/matches/invites/join", "auth", (ctx) => {
  requireAuth(ctx);
  return ok({ matchId: 1, status: 2 });
});

// سهم‌ها
route("GET", "/api/matches/:matchId/shares", "auth", (ctx) => {
  const match = db.matches.find((m) => m.id === Number(ctx.params.matchId));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  const rows = [
    { participantId: 0, playerProfileId: match.creatorPlayerProfileId, isCreator: true },
    ...db.participants.filter((p) => p.matchId === match.id && p.status === 2),
  ];
  const per = Math.round(match.totalCost / Math.max(1, rows.length));
  return ok(
    rows.map((p) => {
      const user = userById(p.playerProfileId);
      return {
        participantId: p.participantId ?? p.id,
        playerProfileId: p.playerProfileId,
        name: user ? fullName(user) : "",
        isCreator: Boolean(p.isCreator),
        shareAmount: p.shareAmount ?? (match.costSplitType === 3 ? null : per),
        paidAmount: p.paidAmount ?? 0,
      };
    }),
  );
});

route("PUT", "/api/matches/:matchId/shares", "auth", (ctx) => {
  requireAuth(ctx);
  return undefined; // 204
});

route("POST", "/api/matches/:matchId/pay", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.matchId));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  const accepted = acceptedParticipants(match.id);
  const share = Math.round(match.totalCost / (accepted.length + 1));
  const method = Number(ctx.body?.method ?? 2);
  if (method === 1) {
    const wallet = db.wallets.get(auth.user.id);
    if (wallet.balance < share) throw problem(402, "INSUFFICIENT_BALANCE", "موجودی کیف پول کافی نیست.");
    wallet.balance -= share;
    db.ledger.push({
      id: nextId("ledger"),
      userId: auth.user.id,
      type: 9,
      direction: 2,
      amount: share,
      balanceAfter: wallet.balance,
      description: `پرداخت سهم مچ ${match.id}`,
      createdAt: nowIso(),
    });
    const participant = db.participants.find((p) => p.matchId === match.id && p.playerProfileId === auth.user.id);
    if (participant) participant.paidAmount = share;
    return ok({ status: "Paid", paidNow: share, remainingForGateway: 0, redirectUrl: null, paymentId: null });
  }
  const payment = createGatewayPayment("match", match.id, share, auth.user.id);
  return ok({ status: "Redirect", paidNow: 0, remainingForGateway: share, redirectUrl: mockPayUrl("match", payment.id), paymentId: payment.id });
});

// امتیازدهی هم‌بازی
route("GET", "/api/matches/:matchId/ratings", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const matchId = Number(ctx.params.matchId);
  const result = db.matchResults.get(matchId);
  const mine = db.participants.some((p) => p.matchId === matchId && p.playerProfileId === auth.user.id);
  const canRate = Boolean(result && mine);
  const players = (result?.players ?? [])
    .filter((p) => p.playerProfileId !== auth.user.id)
    .map((p) => ({ playerProfileId: p.playerProfileId, name: p.name, avatarUrl: p.avatarUrl, myScore: null, myTags: null, myComment: null }));
  return ok({
    canRate,
    reason: canRate ? null : "پس از ثبت نتیجه‌ی بازی می‌توانید به هم‌بازی‌ها امتیاز بدهید.",
    opensAt: result?.recordedAt ?? null,
    closesAt: null,
    players,
  });
});

route("POST", "/api/matches/:matchId/ratings", "auth", (ctx) => {
  requireAuth(ctx);
  return undefined; // 204
});

// نتیجه‌ی بازی
route("GET", "/api/matches/:matchId/result", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.matchId));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  const isCreator = match.creatorPlayerProfileId === auth.user.id;
  const result = db.matchResults.get(match.id) ?? null;
  const candidates = [...new Set([match.creatorPlayerProfileId, ...db.participants.filter((p) => p.matchId === match.id && p.status === 2).map((p) => p.playerProfileId)])]
    .map((id) => {
      const user = userById(id);
      return { playerProfileId: id, name: user ? fullName(user) : "", avatarUrl: user?.avatarUrl ?? null, team: 0, isWinner: false };
    });
  const canRecord = isCreator && [5, 6, 7].includes(match.status);
  return ok({
    canRecord,
    reason: canRecord ? null : isCreator ? "فقط بازی‌های تأییدشده نتیجه می‌گیرند." : "فقط سازنده‌ی بازی می‌تواند نتیجه را ثبت کند.",
    editableUntil: result ? new Date(Date.parse(result.recordedAt) + 3600000).toISOString() : null,
    candidates,
    result,
  });
});

route("PUT", "/api/matches/:matchId/result", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.matchId));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  if (match.creatorPlayerProfileId !== auth.user.id) throw problem(403, "FORBIDDEN", "فقط سازنده می‌تواند نتیجه را ثبت کند.");
  const dto = ctx.body ?? {};
  const teamA = dto.teamA ?? [];
  const teamB = dto.teamB ?? [];
  if (teamA.length === 0 || teamA.length !== teamB.length) {
    throw problem(400, "INVALID_TEAMS", "بازیکنان هر دو تیم باید مساوی انتخاب شوند.");
  }
  const nameOf = (id) => {
    const user = userById(id);
    return { playerProfileId: id, name: user ? fullName(user) : "", avatarUrl: user?.avatarUrl ?? null };
  };
  const sets = dto.sets ?? [];
  const aWins = sets.reduce((a, s) => a + (Number(s.teamA) > Number(s.teamB) ? 1 : 0), 0);
  const bWins = sets.reduce((a, s) => a + (Number(s.teamB) > Number(s.teamA) ? 1 : 0), 0);
  const result = {
    matchId: match.id,
    winnerTeam: aWins >= bWins ? 1 : 2,
    players: [
      ...teamA.map((id) => ({ ...nameOf(id), team: 1, isWinner: aWins >= bWins })),
      ...teamB.map((id) => ({ ...nameOf(id), team: 2, isWinner: bWins > aWins })),
    ],
    sets: sets.map((s) => ({ teamA: Number(s.teamA), teamB: Number(s.teamB) })),
    recordedAt: nowIso(),
    canEdit: true,
    editableUntil: new Date(Date.now() + 3600000).toISOString(),
  };
  db.matchResults.set(match.id, result);
  match.status = 7;
  return ok(result);
});

route("DELETE", "/api/matches/:matchId/result", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.matchId));
  if (!match) throw problem(404, "NOT_FOUND", "بازی پیدا نشد.");
  if (match.creatorPlayerProfileId !== auth.user.id) throw problem(403, "FORBIDDEN", "فقط سازنده می‌تواند نتیجه را حذف کند.");
  db.matchResults.delete(match.id);
  return undefined; // 204
});

// آمار بازیکن (قرارداد MatchResultsController)
route("GET", "/api/profile/stats", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  return ok(playerStatsDto(auth.user));
});

// ==================================================================
// بازیکنان و دوستان
// ==================================================================

route("GET", "/api/players/suggested", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const friendIds = new Set(
    db.friendships
      .filter((f) => f.status === 2 && (f.player1ProfileId === auth.user.id || f.player2ProfileId === auth.user.id))
      .map((f) => (f.player1ProfileId === auth.user.id ? f.player2ProfileId : f.player1ProfileId)),
  );
  return ok(
    db.users
      .filter((u) => u.id !== auth.user.id && !friendIds.has(u.id) && u.isActive)
      .slice(0, 6)
      .map((u) => ({
        playerProfileId: u.id,
        name: fullName(u),
        avatarUrl: u.avatarUrl,
        skillLevel: u.skillLevel,
        ratingAverage: 4.3,
        ratingCount: 8,
        cityId: u.cityId,
      })),
  );
});

route("GET", "/api/players/:playerProfileId", "public", (ctx) => {
  const user = userById(Number(ctx.params.playerProfileId));
  if (!user) throw problem(404, "NOT_FOUND", "بازیکن پیدا نشد.");
  const tagCounts = { "خوش قول": 12, "منصف": 9, "هم‌تیمی خوب": 7 };
  return ok({
    playerProfileId: user.id,
    name: fullName(user),
    avatarUrl: user.avatarUrl,
    skillLevel: user.skillLevel,
    ratingAverage: 4.4,
    ratingCount: 15,
    matchesPlayed: playerStatsDto(user).played,
    tagCounts,
  });
});

route("GET", "/api/players", "public", (ctx) => {
  const { page, pageSize } = pageParams(ctx.query);
  const q = (ctx.query.get("q") ?? "").trim();
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  let rows = db.users.filter((u) => u.isActive);
  if (q) rows = rows.filter((u) => fullName(u).includes(q) || u.mobile === q);
  if (cityId) rows = rows.filter((u) => u.cityId === cityId);
  return ok(
    paged(
      slicePage(rows, page, pageSize).map((u) => ({
        playerProfileId: u.id,
        name: fullName(u),
        avatarUrl: u.avatarUrl,
        skillLevel: u.skillLevel,
        ratingAverage: 4.3,
        ratingCount: 8,
        cityId: u.cityId,
      })),
      page,
      pageSize,
      rows.length,
    ),
  );
});

route("GET", "/api/friends", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const ids = db.friendships
    .filter((f) => f.status === 2 && (f.player1ProfileId === auth.user.id || f.player2ProfileId === auth.user.id))
    .map((f) => (f.player1ProfileId === auth.user.id ? f.player2ProfileId : f.player1ProfileId));
  return ok(ids.map(friendDto).filter(Boolean));
});

route("GET", "/api/friends/requests", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const rows = [];
  for (const r of db.friendRequests.filter((x) => x.status === 1)) {
    const friend = friendDto(r.fromProfileId);
    if (!friend) continue;
    if (r.toProfileId === auth.user.id) rows.push({ id: r.id, player: friend, isIncoming: true });
    else if (r.fromProfileId === auth.user.id) rows.push({ id: r.id, player: friend, isIncoming: false });
  }
  return ok(rows);
});

route("POST", "/api/friends/requests", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const targetId = Number(ctx.body?.playerProfileId ?? 0);
  if (targetId === auth.user.id) throw problem(400, "SELF_REQUEST", "نمی‌توانید به خودتان درخواست بدهید.");
  const target = userById(targetId);
  if (!target) throw problem(404, "NOT_FOUND", "این بازیکن پیدا نشد.");
  if (db.friendships.some((f) => f.status === 2 && ((f.player1ProfileId === auth.user.id && f.player2ProfileId === targetId) || (f.player2ProfileId === auth.user.id && f.player1ProfileId === targetId)))) {
    throw problem(409, "ALREADY_FRIENDS", "شما قبلاً دوست هستید.");
  }
  if (db.friendRequests.some((r) => r.status === 1 && ((r.fromProfileId === auth.user.id && r.toProfileId === targetId) || (r.fromProfileId === targetId && r.toProfileId === auth.user.id)))) {
    throw problem(409, "REQUEST_PENDING", "درخواست قبلاً ارسال شده است.");
  }
  const id = nextId("friendReq");
  db.friendRequests.push({ id, fromProfileId: auth.user.id, toProfileId: targetId, status: 1 });
  return ok({ id });
});

route("POST", "/api/friends/requests/:id/accept", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const request = db.friendRequests.find((r) => r.id === Number(ctx.params.id));
  if (!request || request.status !== 1) throw problem(404, "NOT_FOUND", "درخواست پیدا نشد.");
  if (request.toProfileId !== auth.user.id) throw problem(403, "FORBIDDEN", "این درخواست برای شما نیست.");
  request.status = 2;
  db.friendships.push({ id: nextId("friendReq"), player1ProfileId: request.fromProfileId, player2ProfileId: request.toProfileId, status: 2 });
  return undefined; // 204
});

route("POST", "/api/friends/requests/:id/reject", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const request = db.friendRequests.find((r) => r.id === Number(ctx.params.id));
  if (!request || request.status !== 1) throw problem(404, "NOT_FOUND", "درخواست پیدا نشد.");
  if (request.toProfileId !== auth.user.id) throw problem(403, "FORBIDDEN", "این درخواست برای شما نیست.");
  request.status = 3;
  return undefined; // 204
});

route("DELETE", "/api/friends/requests/:id", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const idx = db.friendRequests.findIndex((r) => r.id === Number(ctx.params.id) && r.fromProfileId === auth.user.id && r.status === 1);
  if (idx !== -1) db.friendRequests.splice(idx, 1);
  return undefined; // 204
});

route("DELETE", "/api/friends/:playerProfileId", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const target = Number(ctx.params.playerProfileId);
  const idx = db.friendships.findIndex(
    (f) => f.status === 2 && ((f.player1ProfileId === auth.user.id && f.player2ProfileId === target) || (f.player2ProfileId === auth.user.id && f.player1ProfileId === target)),
  );
  if (idx !== -1) db.friendships.splice(idx, 1);
  return undefined; // 204
});

route("GET", "/api/friends/blocks", "auth", () => ok([]));
route("POST", "/api/friends/blocks/:playerProfileId", "auth", () => undefined);
route("DELETE", "/api/friends/blocks/:playerProfileId", "auth", () => undefined);

// ==================================================================
// مربیان — /api/coaches/*
// ==================================================================

route("GET", "/api/coaches", "public", (ctx) => {
  const { page, pageSize } = pageParams(ctx.query);
  const q = (ctx.query.get("q") ?? "").trim();
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  let rows = db.coaches.filter((c) => c.isVerified && c.isActive);
  if (q) rows = rows.filter((c) => c.name.includes(q) || c.specialization.includes(q));
  if (cityId) rows = rows.filter((c) => c.cityId === cityId);
  return ok(paged(slicePage(rows, page, pageSize).map(coachCardDto), page, pageSize, rows.length));
});

route("GET", "/api/coaches/me", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const coach = db.coaches.find((c) => c.userId === auth.user.id);
  if (!coach) throw problem(404, "NOT_FOUND", "پروفایل مربی برای شما ثبت نشده است.");
  return ok(coachMeDto(coach));
});

route("PUT", "/api/coaches/me", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  let coach = db.coaches.find((c) => c.userId === auth.user.id);
  if (!coach) {
    coach = {
      id: nextId("court"), // شمارنده‌ی مشترک کافی است
      userId: auth.user.id,
      name: fullName(auth.user),
      avatarUrl: auth.user.avatarUrl,
      specialization: String(ctx.body?.specialization ?? "عمومی"),
      experienceYears: Number(ctx.body?.experienceYears ?? 0),
      hourlyRate: Number(ctx.body?.hourlyRate ?? 500000),
      averageRating: 0,
      reviewCount: 0,
      totalStudents: 0,
      cityId: auth.user.cityId,
      isVerified: false,
      isActive: true,
      biography: ctx.body?.biography ?? null,
    };
    db.coaches.push(coach);
    if (!auth.user.roles.includes("Coach")) auth.user.roles.push("Coach");
  } else {
    Object.assign(coach, {
      specialization: ctx.body?.specialization ?? coach.specialization,
      experienceYears: ctx.body?.experienceYears ?? coach.experienceYears,
      biography: ctx.body?.biography ?? coach.biography,
      hourlyRate: ctx.body?.hourlyRate ?? coach.hourlyRate,
    });
  }
  return ok(coachMeDto(coach));
});

route("GET", "/api/coaches/me/students", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const coach = db.coaches.find((c) => c.userId === auth.user.id);
  if (!coach) throw problem(404, "NOT_FOUND", "پروفایل مربی برای شما ثبت نشده است.");
  return ok(
    db.coachStudents
      .filter((s) => s.coachId === coach.id)
      .map((s) => {
        const user = userById(s.playerProfileId);
        return {
          playerProfileId: s.playerProfileId,
          name: user ? fullName(user) : "",
          avatarUrl: user?.avatarUrl ?? null,
          totalPracticeHours: s.totalPracticeHours,
          enrollmentDate: s.enrollmentDate,
        };
      }),
  );
});

route("POST", "/api/coaches/me/slots", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const coach = db.coaches.find((c) => c.userId === auth.user.id);
  if (!coach) throw problem(404, "NOT_FOUND", "پروفایل مربی برای شما ثبت نشده است.");
  const slot = {
    id: nextId("slot"),
    coachId: coach.id,
    startAt: String(ctx.body?.startAt ?? nowIso()),
    endAt: String(ctx.body?.endAt ?? nowIso()),
    status: 1,
  };
  db.coachSlots.push(slot);
  return created(coachSlotDto(slot));
});

route("DELETE", "/api/coaches/me/slots/:slotId", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const coach = db.coaches.find((c) => c.userId === auth.user.id);
  if (!coach) throw problem(404, "NOT_FOUND", "پروفایل مربی برای شما ثبت نشده است.");
  const slot = db.coachSlots.find((s) => s.id === Number(ctx.params.slotId) && s.coachId === coach.id);
  if (!slot) throw problem(404, "NOT_FOUND", "ساعت پیدا نشد.");
  slot.status = 3;
  return undefined; // 204
});

route("GET", "/api/coaches/:id", "public", (ctx) => {
  const coach = db.coaches.find((c) => c.id === Number(ctx.params.id));
  if (!coach) throw problem(404, "NOT_FOUND", "مربی پیدا نشد.");
  return ok(coachDetailDto(coach, ctx));
});

route("POST", "/api/coaches/:id/enroll", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const coach = db.coaches.find((c) => c.id === Number(ctx.params.id));
  if (!coach) throw problem(404, "NOT_FOUND", "مربی پیدا نشد.");
  if (!db.coachStudents.some((s) => s.coachId === coach.id && s.playerProfileId === auth.user.id)) {
    db.coachStudents.push({ coachId: coach.id, playerProfileId: auth.user.id, totalPracticeHours: 0, enrollmentDate: nowIso() });
    coach.totalStudents++;
  }
  return undefined; // 204
});

route("DELETE", "/api/coaches/:id/enroll", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const idx = db.coachStudents.findIndex((s) => s.coachId === Number(ctx.params.id) && s.playerProfileId === auth.user.id);
  if (idx !== -1) {
    db.coachStudents.splice(idx, 1);
    const coach = db.coaches.find((c) => c.id === Number(ctx.params.id));
    if (coach) coach.totalStudents = Math.max(0, coach.totalStudents - 1);
  }
  return undefined; // 204
});

route("POST", "/api/coaches/:id/reviews", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const coach = db.coaches.find((c) => c.id === Number(ctx.params.id));
  if (!coach) throw problem(404, "NOT_FOUND", "مربی پیدا نشد.");
  db.coachReviews.push({
    id: nextId("review"),
    coachId: coach.id,
    userId: auth.user.id,
    rating: Math.min(5, Math.max(1, Number(ctx.body?.rating ?? 5))),
    comment: ctx.body?.comment ?? null,
    createdAt: nowIso(),
  });
  return undefined; // 204
});

route("POST", "/api/coaches/:id/slots/:slotId/reserve", "auth", (ctx) => {
  const slot = db.coachSlots.find((s) => s.id === Number(ctx.params.slotId));
  if (!slot) throw problem(404, "NOT_FOUND", "ساعت پیدا نشد.");
  slot.status = 2;
  return undefined; // 204
});

// ==================================================================
// پروفایل — /api/profile/*
// ==================================================================

route("GET", "/api/profile", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  return ok(profileDto(auth.user));
});

route("PUT", "/api/profile", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const dto = ctx.body ?? {};
  const city = cityById.get(Number(dto.cityId ?? auth.user.cityId));
  if (!city) throw problem(400, "INVALID_CITY", "شهر معتبر نیست.");
  if (dto.avatarUrl && !String(dto.avatarUrl).startsWith("/uploads/")) {
    throw problem(400, "INVALID_IMAGE_URL", "عکس باید از طریق آپلود فیکسه ثبت شود.");
  }
  for (const key of ["name", "lastName", "email", "gender", "description", "avatarUrl", "skillLevel", "status", "dominantHand", "preferredSide", "birthYear", "playingSinceYear", "weeklySessionsGoal", "preferredPlayTimes", "competitiveLevel", "budgetLevel", "willingToTravelKm"]) {
    if (dto[key] !== undefined) auth.user[key] = dto[key];
  }
  auth.user.cityId = city.id;
  auth.user.provinceId = city.provinceId;
  return undefined; // 204
});

route("GET", "/api/profile/completeness", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const missing = [];
  if (!auth.user.avatarUrl) missing.push("عکس پروفایل");
  if (!auth.user.skillLevel) missing.push("سطح بازی");
  if (!auth.user.description) missing.push("معرفی کوتاه");
  if (!auth.user.dominantHand) missing.push("دست غالب");
  if (!auth.user.preferredSide) missing.push("سمت ترجیحی زمین");
  if (!auth.user.birthYear) missing.push("سال تولد");
  return ok({ percent: 70, missing });
});

// ==================================================================
// تورنمنت‌ها — /api/tournaments/*
// ==================================================================

route("GET", "/api/tournaments", "public", (ctx) => {
  const { page, pageSize } = pageParams(ctx.query);
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  const status = ctx.query.get("status") ? Number(ctx.query.get("status")) : null;
  let rows = db.tournaments;
  if (cityId) rows = rows.filter((t) => db.clubs.find((c) => c.id === t.clubId)?.cityId === cityId);
  if (status) rows = rows.filter((t) => t.status === status);
  return ok(paged(slicePage(rows, page, pageSize).map(tournamentCardDto), page, pageSize, rows.length));
});

route("GET", "/api/tournaments/mine", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const rows = db.tournaments.filter((t) =>
    db.tournamentTeams.some((team) => team.tournamentId === t.id && (team.player1Id === auth.user.id || team.player2Id === auth.user.id)),
  );
  return ok(rows.map(tournamentCardDto));
});

route("GET", "/api/tournaments/:id", "public", (ctx) => {
  const tournament = db.tournaments.find((t) => t.id === Number(ctx.params.id));
  if (!tournament) throw problem(404, "NOT_FOUND", "تورنمنت پیدا نشد.");
  return ok(tournamentDetailDto(tournament, ctx));
});

route("POST", "/api/tournaments/:id/teams", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const tournament = db.tournaments.find((t) => t.id === Number(ctx.params.id));
  if (!tournament) throw problem(404, "NOT_FOUND", "تورنمنت پیدا نشد.");
  if (tournament.status !== 2) throw problem(409, "REGISTRATION_CLOSED", "ثبت‌نام در این تورنمنت باز نیست.");
  const partnerId = Number(ctx.body?.partnerPlayerProfileId ?? 0);
  if (!userById(partnerId)) throw problem(400, "INVALID_PARTNER", "هم‌تیمی معتبر نیست.");
  const id = nextId("team");
  db.tournamentTeams.push({
    id,
    tournamentId: tournament.id,
    name: ctx.body?.teamName?.trim() || `تیم ${fullName(auth.user)}`,
    status: 2,
    seed: null,
    finalPlacement: null,
    player1Id: auth.user.id,
    player2Id: partnerId,
  });
  return created(id); // قرارداد: فقط شناسه‌ی تیم
});

route("POST", "/api/tournaments/:id/teams/:teamId/respond", "auth", (ctx) => {
  requireAuth(ctx);
  return undefined; // 204
});

route("DELETE", "/api/tournaments/:id/teams/:teamId", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const team = db.tournamentTeams.find((t) => t.id === Number(ctx.params.teamId));
  if (team && (team.player1Id === auth.user.id || team.player2Id === auth.user.id)) team.status = 3;
  return undefined; // 204
});

// مدیریت تورنمنت (پنل مالک) — حداقلی
route("POST", "/api/manage/tournaments", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const id = nextId("tournament");
  const t = {
    id,
    clubId: Number(ctx.body?.clubId ?? 1),
    title: String(ctx.body?.title ?? "تورنمنت جدید"),
    description: ctx.body?.description ?? null,
    bannerUrl: ctx.body?.bannerUrl ?? null,
    format: Number(ctx.body?.format ?? 1),
    status: 1,
    startDate: ctx.body?.startDate ?? tehranHourIso(14, 9),
    endDate: ctx.body?.endDate ?? tehranHourIso(14, 20),
    registrationDeadline: ctx.body?.registrationDeadline ?? tehranHourIso(10, 23),
    minTeams: Number(ctx.body?.minTeams ?? 4),
    maxTeams: Number(ctx.body?.maxTeams ?? 16),
    entryFee: Number(ctx.body?.entryFee ?? 0),
    prizeDescription: ctx.body?.prizeDescription ?? null,
    requiredGender: ctx.body?.requiredGender ?? null,
    minSkillLevel: ctx.body?.minSkillLevel ?? null,
    maxSkillLevel: ctx.body?.maxSkillLevel ?? null,
    cancelReason: null,
  };
  db.tournaments.push(t);
  return created(id);
});

route("PUT", "/api/manage/tournaments/:id", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const t = db.tournaments.find((x) => x.id === Number(ctx.params.id));
  if (t) Object.assign(t, { title: ctx.body?.title ?? t.title, description: ctx.body?.description ?? t.description });
  return undefined;
});

route("POST", "/api/manage/tournaments/:id/open-registration", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  const t = db.tournaments.find((x) => x.id === Number(ctx.params.id));
  if (t) t.status = 2;
  return undefined;
});

route("POST", "/api/manage/tournaments/:id/close-registration", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  const t = db.tournaments.find((x) => x.id === Number(ctx.params.id));
  if (t) t.status = 3;
  return undefined;
});

route("POST", "/api/manage/tournaments/:id/start", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  const t = db.tournaments.find((x) => x.id === Number(ctx.params.id));
  if (t) t.status = 4;
  return undefined;
});

route("POST", "/api/manage/tournaments/:id/cancel", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  const t = db.tournaments.find((x) => x.id === Number(ctx.params.id));
  if (t) { t.status = 6; t.cancelReason = ctx.body?.reason ?? null; }
  return undefined;
});

route("PUT", "/api/manage/tournaments/:id/seeds", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  for (const item of ctx.body?.seeds ?? []) {
    const team = db.tournamentTeams.find((t) => t.id === Number(item.teamId));
    if (team) team.seed = Number(item.seed);
  }
  return undefined;
});

route("PUT", "/api/manage/tournaments/:id/matches/:matchId/schedule", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const m = db.tournamentMatches.find((x) => x.id === Number(ctx.params.matchId));
  if (m) {
    m.courtId = Number(ctx.body?.courtId ?? m.courtId);
    m.scheduledStart = ctx.body?.startTime ?? m.scheduledStart;
    m.scheduledEnd = ctx.body?.endTime ?? m.scheduledEnd;
    m.status = 2;
  }
  return undefined;
});

route("POST", "/api/manage/tournaments/:id/matches/:matchId/result", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const m = db.tournamentMatches.find((x) => x.id === Number(ctx.params.matchId));
  if (m) {
    const sets = ctx.body?.sets ?? [];
    m.sets = sets;
    m.team1Sets = sets.filter((s) => s.team1 > s.team2).length;
    m.team2Sets = sets.filter((s) => s.team2 > s.team1).length;
    m.winnerTeamId = m.team1Sets >= m.team2Sets ? m.team1Id : m.team2Id;
    m.status = 3;
  }
  return undefined;
});

route("POST", "/api/manage/tournaments/:id/matches/:matchId/walkover", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const m = db.tournamentMatches.find((x) => x.id === Number(ctx.params.matchId));
  if (m) { m.winnerTeamId = Number(ctx.body?.winnerTeamId ?? m.team1Id); m.status = 4; }
  return undefined;
});

// ==================================================================
// محصولات و سفارش‌ها — /api/products و /api/orders
// ==================================================================

route("GET", "/api/products", "public", (ctx) => {
  const { page, pageSize } = pageParams(ctx.query);
  const clubId = ctx.query.get("clubId") ? Number(ctx.query.get("clubId")) : null;
  const q = (ctx.query.get("q") ?? "").trim();
  let rows = db.products;
  if (clubId) rows = rows.filter((p) => p.clubId === clubId);
  if (q) rows = rows.filter((p) => p.name.includes(q));
  return ok(paged(slicePage(rows, page, pageSize).map(productDto), page, pageSize, rows.length));
});

route("GET", "/api/products/:id", "public", (ctx) => {
  const product = db.products.find((p) => p.id === Number(ctx.params.id));
  if (!product) throw problem(404, "NOT_FOUND", "محصول پیدا نشد.");
  return ok(productDto(product));
});

route("POST", "/api/products", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const product = {
    id: nextId("product"),
    clubId: Number(ctx.body?.clubId ?? 1),
    name: String(ctx.body?.name ?? "محصول جدید"),
    description: ctx.body?.description ?? null,
    imageUrl: ctx.body?.imageUrl ?? null,
    category: Number(ctx.body?.category ?? 5),
    price: Number(ctx.body?.price ?? 0),
    stockQuantity: Number(ctx.body?.stockQuantity ?? 0),
  };
  db.products.push(product);
  return created(productDto(product));
});

route("PUT", "/api/products/:id", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const product = db.products.find((p) => p.id === Number(ctx.params.id));
  if (!product) throw problem(404, "NOT_FOUND", "محصول پیدا نشد.");
  Object.assign(product, {
    name: ctx.body?.name ?? product.name,
    description: ctx.body?.description ?? product.description,
    imageUrl: ctx.body?.imageUrl ?? product.imageUrl,
    category: ctx.body?.category ?? product.category,
    price: ctx.body?.price ?? product.price,
    stockQuantity: ctx.body?.stockQuantity ?? product.stockQuantity,
  });
  return undefined; // 204
});

route("DELETE", "/api/products/:id", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const idx = db.products.findIndex((p) => p.id === Number(ctx.params.id));
  if (idx !== -1) db.products.splice(idx, 1);
  return undefined; // 204
});

route("POST", "/api/orders", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const dto = ctx.body ?? {};
  const items = dto.items ?? [];
  if (!items.length) throw problem(400, "EMPTY_ORDER", "سبد خرید خالی است.");
  const lines = items.map((item) => {
    const product = db.products.find((p) => p.id === Number(item.productId));
    if (!product) throw problem(400, "INVALID_PRODUCT", "یکی از محصولات معتبر نیست.");
    const quantity = Math.max(1, Number(item.quantity ?? 1));
    if (product.stockQuantity < quantity) throw problem(409, "OUT_OF_STOCK", "موجودی یکی از محصولات کافی نیست.");
    return { productId: product.id, name: product.name, quantity, unitPrice: product.price };
  });
  const order = {
    id: nextId("order"),
    userId: auth.user.id,
    clubId: db.products.find((p) => p.id === lines[0].productId)?.clubId ?? null,
    status: 1,
    totalAmount: lines.reduce((a, l) => a + l.unitPrice * l.quantity, 0),
    deliveryAddress: String(dto.deliveryAddress ?? "").trim(),
    createdAt: nowIso(),
    paidAt: null,
    items: lines,
  };
  db.orders.push(order);
  return created(orderDto(order));
});

route("GET", "/api/orders/mine", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  return ok(db.orders.filter((o) => o.userId === auth.user.id).map(orderDto));
});

route("GET", "/api/orders/:id", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const order = db.orders.find((o) => o.id === Number(ctx.params.id));
  if (!order) throw problem(404, "NOT_FOUND", "سفارش پیدا نشد.");
  if (order.userId !== auth.user.id && auth.role !== "Admin" && auth.role !== "SuperAdmin" && auth.role !== "ClubOwner") {
    throw problem(403, "FORBIDDEN", "این سفارش متعلق به شما نیست.");
  }
  return ok(orderDto(order));
});

route("POST", "/api/orders/:id/pay", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const order = db.orders.find((o) => o.id === Number(ctx.params.id));
  if (!order) throw problem(404, "NOT_FOUND", "سفارش پیدا نشد.");
  if (order.status !== 1) throw problem(409, "INVALID_STATE", "این سفارش قابل پرداخت نیست.");
  const method = Number(ctx.body?.method ?? 2);
  if (method === 1) {
    const wallet = db.wallets.get(auth.user.id);
    if (wallet.balance < order.totalAmount) throw problem(402, "INSUFFICIENT_BALANCE", "موجودی کیف پول کافی نیست.");
    wallet.balance -= order.totalAmount;
    db.ledger.push({
      id: nextId("ledger"),
      userId: auth.user.id,
      type: 10,
      direction: 2,
      amount: order.totalAmount,
      balanceAfter: wallet.balance,
      description: `پرداخت سفارش ${order.id}`,
      createdAt: nowIso(),
    });
    order.status = 2;
    order.paidAt = nowIso();
    for (const line of order.items) {
      const product = db.products.find((p) => p.id === line.productId);
      if (product) product.stockQuantity = Math.max(0, product.stockQuantity - line.quantity);
    }
    return ok({ status: "Paid", redirectUrl: null });
  }
  const payment = createGatewayPayment("order", order.id, order.totalAmount, auth.user.id);
  return ok({ status: "Redirect", redirectUrl: mockPayUrl("order", payment.id) });
});

route("POST", "/api/orders/:id/cancel", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const order = db.orders.find((o) => o.id === Number(ctx.params.id));
  if (!order || order.userId !== auth.user.id) throw problem(404, "NOT_FOUND", "سفارش پیدا نشد.");
  if (order.status !== 1) throw problem(409, "INVALID_STATE", "فقط سفارش پرداخت‌نشده قابل لغو است.");
  order.status = 4;
  return undefined; // 204
});

route("POST", "/api/orders/:id/deliver", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const order = db.orders.find((o) => o.id === Number(ctx.params.id));
  if (!order) throw problem(404, "NOT_FOUND", "سفارش پیدا نشد.");
  if (order.status !== 2) throw problem(409, "INVALID_STATE", "فقط سفارش پرداخت‌شده قابل تحویل است.");
  order.status = 3;
  return undefined; // 204
});

route("POST", "/api/orders/:id/refund", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const order = db.orders.find((o) => o.id === Number(ctx.params.id));
  if (!order) throw problem(404, "NOT_FOUND", "سفارش پیدا نشد.");
  if (order.status !== 2) throw problem(409, "INVALID_STATE", "فقط سفارش پرداخت‌شده و تحویل‌نشده قابل بازپرداخت است.");
  order.status = 5;
  const wallet = db.wallets.get(order.userId);
  wallet.balance += order.totalAmount;
  db.ledger.push({
    id: nextId("ledger"),
    userId: order.userId,
    type: 3,
    direction: 1,
    amount: order.totalAmount,
    balanceAfter: wallet.balance,
    description: `بازگشت وجه سفارش ${order.id}`,
    createdAt: nowIso(),
  });
  return undefined; // 204
});

// ==================================================================
// بازارچه — /api/listings/*
// ==================================================================

route("GET", "/api/listings/review-queue", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  return ok(db.listings.filter((l) => l.status === 2).map(listingListDto));
});

route("GET", "/api/listings/mine", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  return ok(db.listings.filter((l) => l.sellerUserId === auth.user.id).map(listingListDto));
});

route("GET", "/api/listings", "public", (ctx) => {
  const { page, pageSize } = pageParams(ctx.query);
  const cityId = ctx.query.get("cityId") ? Number(ctx.query.get("cityId")) : null;
  const type = ctx.query.get("type") ? Number(ctx.query.get("type")) : null;
  const q = (ctx.query.get("q") ?? "").trim();
  let rows = db.listings.filter((l) => l.status === 3);
  if (cityId) rows = rows.filter((l) => l.cityId === cityId);
  if (type) rows = rows.filter((l) => l.type === type);
  if (q) rows = rows.filter((l) => l.title.includes(q));
  return ok(paged(slicePage(rows, page, pageSize).map(listingListDto), page, pageSize, rows.length));
});

route("GET", "/api/listings/:id", "public", (ctx) => {
  const listing = db.listings.find((l) => l.id === Number(ctx.params.id));
  if (!listing) throw problem(404, "NOT_FOUND", "آگهی پیدا نشد.");
  return ok(listingDetailDto(listing));
});

route("POST", "/api/listings", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const dto = ctx.body ?? {};
  if (!dto.imageUrls?.length) throw problem(400, "IMAGE_REQUIRED", "حداقل یک عکس لازم است.");
  if (dto.type === 4 && !dto.sharePercent) throw problem(400, "SHARE_REQUIRED", "برای فروش سهم، درصد سهم لازم است.");
  const id = nextId("listing");
  const listing = {
    id,
    type: Number(dto.type ?? 1),
    status: 1,
    title: String(dto.title ?? "آگهی جدید"),
    description: dto.description ?? null,
    price: Number(dto.price ?? 0),
    isNegotiable: Boolean(dto.isNegotiable ?? true),
    cityId: Number(dto.cityId ?? 1),
    address: dto.address ?? null,
    latitude: dto.latitude ?? null,
    longitude: dto.longitude ?? null,
    areaSquareMeters: dto.areaSquareMeters ?? null,
    courtsCount: dto.courtsCount ?? null,
    sharePercent: dto.sharePercent ?? null,
    sellerUserId: auth.user.id,
    imageUrls: dto.imageUrls ?? [],
    publishedAt: null,
    expiresAt: null,
    createdAt: nowIso(),
  };
  db.listings.push(listing);
  return created(listingDetailDto(listing));
});

route("PUT", "/api/listings/:id", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const listing = db.listings.find((l) => l.id === Number(ctx.params.id));
  if (!listing || listing.sellerUserId !== auth.user.id) throw problem(404, "NOT_FOUND", "آگهی پیدا نشد.");
  Object.assign(listing, {
    title: ctx.body?.title ?? listing.title,
    description: ctx.body?.description ?? listing.description,
    price: ctx.body?.price ?? listing.price,
    isNegotiable: ctx.body?.isNegotiable ?? listing.isNegotiable,
    address: ctx.body?.address ?? listing.address,
  });
  return undefined; // 204
});

route("DELETE", "/api/listings/:id", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const idx = db.listings.findIndex((l) => l.id === Number(ctx.params.id) && l.sellerUserId === auth.user.id);
  if (idx !== -1) db.listings.splice(idx, 1);
  return undefined; // 204
});

route("POST", "/api/listings/:id/submit", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const listing = db.listings.find((l) => l.id === Number(ctx.params.id) && l.sellerUserId === auth.user.id);
  if (!listing) throw problem(404, "NOT_FOUND", "آگهی پیدا نشد.");
  if (![1, 7].includes(listing.status)) throw problem(409, "INVALID_STATE_TRANSITION", "فقط پیش‌نویس یا آگهی ردشده قابل ارسال است.");
  if (!listing.imageUrls.length) throw problem(400, "IMAGE_REQUIRED", "حداقل یک عکس لازم است.");
  listing.status = 2;
  return undefined; // 204
});

route("POST", "/api/listings/:id/approve", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const listing = db.listings.find((l) => l.id === Number(ctx.params.id));
  if (!listing || listing.status !== 2) throw problem(409, "INVALID_STATE_TRANSITION", "آگهی در انتظار بررسی نیست.");
  listing.status = 3;
  listing.publishedAt = nowIso();
  return undefined; // 204
});

route("POST", "/api/listings/:id/reject", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const listing = db.listings.find((l) => l.id === Number(ctx.params.id));
  if (!listing || listing.status !== 2) throw problem(409, "INVALID_STATE_TRANSITION", "آگهی در انتظار بررسی نیست.");
  listing.status = 7;
  return undefined; // 204
});

route("POST", "/api/listings/revisions/:revisionId/approve", ["Admin", "SuperAdmin"], () => undefined);
route("POST", "/api/listings/revisions/:revisionId/reject", ["Admin", "SuperAdmin"], () => undefined);

// ==================================================================
// اجاره‌دهنده — /api/rental-owner/*
// ==================================================================

route("POST", "/api/rental-owner/apply", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  if (db.rentalOwners.some((r) => r.userId === auth.user.id)) {
    throw problem(409, "ALREADY_APPLIED", "درخواست شما قبلاً ثبت شده است.");
  }
  const owner = {
    id: nextId("rentalOwner"),
    userId: auth.user.id,
    businessName: String(ctx.body?.businessName ?? "").trim(),
    description: ctx.body?.description ?? null,
    contactNumber: String(ctx.body?.contactNumber ?? "").trim(),
    isVerified: false,
    clubId: null,
  };
  db.rentalOwners.push(owner);
  if (!auth.user.roles.includes("ClubOwner")) auth.user.roles.push("ClubOwner");
  return created(rentalOwnerDto(owner));
});

route("GET", "/api/rental-owner/me", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const owner = db.rentalOwners.find((r) => r.userId === auth.user.id);
  if (!owner) throw problem(404, "NOT_FOUND", "درخواست اجاره‌دهندگی برای شما ثبت نشده است.");
  return ok(rentalOwnerDto(owner));
});

route("PUT", "/api/rental-owner/me", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const owner = db.rentalOwners.find((r) => r.userId === auth.user.id);
  if (!owner) throw problem(404, "NOT_FOUND", "درخواست اجاره‌دهندگی برای شما ثبت نشده است.");
  Object.assign(owner, {
    businessName: ctx.body?.businessName ?? owner.businessName,
    description: ctx.body?.description ?? owner.description,
    contactNumber: ctx.body?.contactNumber ?? owner.contactNumber,
  });
  return ok(rentalOwnerDto(owner));
});

route("GET", "/api/rental-owner/dashboard", ["ClubOwner", "Admin", "SuperAdmin"], (ctx) => {
  const auth = requireRole(ctx, "ClubOwner", "Admin", "SuperAdmin");
  const owner = db.rentalOwners.find((r) => r.userId === auth.user.id) ?? db.rentalOwners[0];
  const club = db.clubs.find((c) => c.id === owner?.clubId) ?? null;
  const courtIds = new Set(db.courts.filter((c) => c.clubId === club?.id).map((c) => c.id));
  const clubBookings = db.bookings.filter((b) => courtIds.has(b.courtId));
  const today = tehranDateKey();
  const weekAhead = Date.now() + 7 * 86400000;
  const rating = club ? clubRating(club.id) : { average: 0, count: 0 };
  const revenue = clubBookings.filter((b) => b.status !== 5 && b.status !== 6 && b.status !== 7).reduce((a, b) => a + b.paidByBooker, 0);
  return ok({
    clubId: club?.id ?? null,
    clubName: club?.name ?? null,
    clubStatus: club?.status ?? null,
    courtsCount: courtIds.size,
    todayBookings: clubBookings.filter((b) => b.startTime.slice(0, 10) === new Date(Date.now() + 3.5 * 3600000).toISOString().slice(0, 10)).length,
    next7DaysBookings: clubBookings.filter((b) => Date.parse(b.startTime) > Date.now() && Date.parse(b.startTime) < weekAhead).length,
    pendingPayments: clubBookings.filter((b) => b.status === 1).length,
    monthRevenue: revenue,
    monthCommission: Math.round(revenue * 0.1),
    monthNet: revenue - Math.round(revenue * 0.1),
    averageRating: rating.average,
    ratingCount: rating.count,
    activeMatchesAtClub: db.matches.filter((m) => m.clubId === club?.id && m.isActive && m.status === 2).length,
    upcomingTournaments: db.tournaments.filter((t) => t.clubId === club?.id && [2, 3].includes(t.status)).length,
    // فیلد اضافی برای شفافیت؛ فرانت نادیده می‌گیرد
    todayKey: today,
    ownerName: owner ? owner.businessName : "",
  });
});

// ==================================================================
// اعلان‌ها و دستگاه‌ها
// ==================================================================

route("GET", "/api/notifications", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const rows = db.notifications.filter((n) => n.userId === auth.user.id).slice().reverse();
  return ok(paged(slicePage(rows, page, pageSize).map(notificationDto), page, pageSize, rows.length));
});

route("GET", "/api/notifications/unread-count", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const count = db.notifications.filter((n) => n.userId === auth.user.id && !n.isRead).length;
  return ok({ count });
});

route("POST", "/api/notifications/:id/read", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const n = db.notifications.find((x) => x.id === Number(ctx.params.id) && x.userId === auth.user.id);
  if (n && !n.isRead) {
    n.isRead = true;
    n.readAt = nowIso();
  }
  return undefined; // 204
});

route("POST", "/api/notifications/read-all", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  for (const n of db.notifications.filter((x) => x.userId === auth.user.id)) {
    n.isRead = true;
    n.readAt = n.readAt ?? nowIso();
  }
  return undefined; // 204
});

route("GET", "/api/notifications/preferences", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  return ok(db.notificationPrefs.get(auth.user.id) ?? { pushEnabled: true, emailEnabled: true, quietHoursStart: null, quietHoursEnd: null });
});

route("PUT", "/api/notifications/preferences", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  db.notificationPrefs.set(auth.user.id, {
    pushEnabled: Boolean(ctx.body?.pushEnabled ?? true),
    emailEnabled: Boolean(ctx.body?.emailEnabled ?? true),
    quietHoursStart: ctx.body?.quietHoursStart ?? null,
    quietHoursEnd: ctx.body?.quietHoursEnd ?? null,
  });
  return undefined; // 204
});

route("POST", "/api/devices", "auth", () => undefined); // 204
route("DELETE", "/api/devices/:token", "auth", () => undefined); // 204

// ==================================================================
// بازخورد — /api/feedback و /api/admin/feedback
// ==================================================================

const FEEDBACK_TYPE_TEXT = { 1: "پیشنهاد", 2: "گزارش خطا", 3: "شکایت" };
const FEEDBACK_STATUS_TEXT = { 1: "باز", 2: "در حال بررسی", 3: "حل شد", 4: "بسته شد" };

route("POST", "/api/feedback", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  const type = Number(ctx.body?.type ?? 1);
  if (![1, 2, 3].includes(type)) throw problem(400, "INVALID_TYPE", "نوع بازخورد نامعتبر است.");
  db.feedbacks.push({
    id: nextId("feedback"),
    userId: auth.user.id,
    type,
    status: 1,
    subject: String(ctx.body?.subject ?? "").trim(),
    message: String(ctx.body?.message ?? "").trim(),
    adminResponse: null,
    createdAt: nowIso(),
    resolvedAt: null,
  });
  return ok({ message: "بازخورد شما ثبت شد و پس از بررسی، پاسخ آن به‌صورت اعلان برای شما می‌آید" });
});

route("GET", "/api/feedback/me", "auth", (ctx) => {
  const auth = requireAuth(ctx);
  return ok(
    db.feedbacks
      .filter((f) => f.userId === auth.user.id)
      .map((f) => ({
        id: f.id,
        type: f.type,
        typeText: FEEDBACK_TYPE_TEXT[f.type],
        status: f.status,
        statusText: FEEDBACK_STATUS_TEXT[f.status],
        subject: f.subject,
        message: f.message,
        adminResponse: f.adminResponse,
        createdAt: f.createdAt,
        resolvedAt: f.resolvedAt,
      })),
  );
});

route("GET", "/api/admin/feedback", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const rows = db.feedbacks.slice().reverse();
  return ok(
    paged(
      slicePage(rows, page, pageSize).map((f) => ({
        id: f.id,
        type: f.type,
        typeText: FEEDBACK_TYPE_TEXT[f.type],
        status: f.status,
        statusText: FEEDBACK_STATUS_TEXT[f.status],
        subject: f.subject,
        message: f.message,
        adminResponse: f.adminResponse,
        createdAt: f.createdAt,
        resolvedAt: f.resolvedAt,
      })),
      page,
      pageSize,
      rows.length,
    ),
  );
});

route("POST", "/api/admin/feedback/:id/resolve", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const feedback = db.feedbacks.find((f) => f.id === Number(ctx.params.id));
  if (!feedback) throw problem(404, "NOT_FOUND", "بازخورد پیدا نشد.");
  const status = Number(ctx.body?.status ?? 3);
  if (![2, 3, 4].includes(status)) throw problem(400, "INVALID_STATUS", "وضعیت نامعتبر است.");
  feedback.status = status;
  feedback.adminResponse = ctx.body?.response ?? null;
  feedback.resolvedAt = [3, 4].includes(status) ? nowIso() : null;
  return undefined; // 204
});

// ==================================================================
// پنل ادمین — /api/admin/*
// ==================================================================

function adminBookingRowDto(b) {
  const dto = bookingDto(b);
  return {
    id: b.id,
    clubName: dto.clubName,
    courtName: dto.courtName,
    startTime: b.startTime,
    bookerName: dto.bookerName,
    bookerMobile: userById(b.userId)?.mobile ?? "",
    totalPrice: b.totalPrice,
    status: b.status,
    paymentMode: b.paymentMode,
    createdAt: b.createdAt,
  };
}

function adminBookingDetailDto(b) {
  const payments = db.payments
    .filter((p) => p.purpose === "booking" && p.refId === b.id)
    .map((p) => ({ id: p.id, amount: p.amount, gateway: p.gateway, trackingCode: p.trackingCode, status: p.status, createdAt: p.createdAt, paidAt: p.paidAt }));
  return {
    row: adminBookingRowDto(b),
    minimumRequiredPayment: b.minimumRequiredPayment,
    holdExpiresAt: b.holdExpiresAt,
    confirmedAt: b.confirmedAt,
    matchId: b.matchId,
    payments,
  };
}

route("GET", "/api/admin/dashboard", ["Admin", "SuperAdmin"], () => {
  const activeBookings = db.bookings.filter((b) => b.status !== 5 && b.status !== 6 && b.status !== 7);
  return ok({
    usersTotal: db.users.length,
    usersActive: db.users.filter((u) => u.isActive).length,
    usersActive30d: db.users.filter((u) => u.isActive).length,
    clubsApproved: db.clubs.filter((c) => c.status === 3).length,
    clubsPending: db.clubs.filter((c) => c.status === 2).length,
    clubsSuspended: db.clubs.filter((c) => c.status === 5).length,
    bookingsToday: db.bookings.filter((b) => b.startTime.slice(0, 10) === tehranDateKey()).length,
    bookings30d: db.bookings.length,
    revenue30d: activeBookings.reduce((a, b) => a + b.paidByBooker, 0),
    matchesOpen: db.matches.filter((m) => m.status === 2 && m.isActive).length,
    matchesCompleted30d: db.matches.filter((m) => m.status === 7).length,
    coachesPending: db.coaches.filter((c) => !c.isVerified).length,
    listingsPending: db.listings.filter((l) => l.status === 2).length,
    withdrawalsPending: db.withdrawals.filter((w) => w.status === 1).length,
  });
});

route("GET", "/api/admin/bookings", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const status = ctx.query.get("status") ? Number(ctx.query.get("status")) : null;
  const q = (ctx.query.get("q") ?? "").trim();
  let rows = db.bookings.slice().reverse();
  if (status) rows = rows.filter((b) => b.status === status);
  if (q) rows = rows.filter((b) => adminBookingRowDto(b).bookerName.includes(q) || adminBookingRowDto(b).clubName.includes(q) || (userById(b.userId)?.mobile ?? "").includes(q));
  return ok(paged(slicePage(rows, page, pageSize).map(adminBookingRowDto), page, pageSize, rows.length));
});

route("GET", "/api/admin/bookings/:id", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const booking = db.bookings.find((b) => b.id === Number(ctx.params.id));
  if (!booking) throw problem(404, "NOT_FOUND", "رزرو پیدا نشد.");
  return ok(adminBookingDetailDto(booking));
});

route("POST", "/api/admin/bookings/:id/cancel", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const booking = db.bookings.find((b) => b.id === Number(ctx.params.id));
  if (!booking) throw problem(404, "NOT_FOUND", "رزرو پیدا نشد.");
  if ([5, 6, 7].includes(booking.status)) throw problem(409, "INVALID_STATE", "این رزرو قبلاً لغو شده است.");
  const refunded = booking.paidByBooker;
  if (refunded > 0) {
    const wallet = db.wallets.get(booking.userId);
    wallet.balance += refunded;
    db.ledger.push({
      id: nextId("ledger"),
      userId: booking.userId,
      type: 3,
      direction: 1,
      amount: refunded,
      balanceAfter: wallet.balance,
      description: `بازگشت وجه لغو رزرو ${booking.id} توسط ادمین`,
      createdAt: nowIso(),
    });
  }
  booking.status = 7;
  db.auditLogs.push({
    id: nextId("audit"),
    userId: ctx.auth.user.id,
    userName: fullName(ctx.auth.user),
    action: "booking.cancel",
    entityType: "CourtBooking",
    entityId: String(booking.id),
    oldValuesJson: null,
    newValuesJson: JSON.stringify({ reason: ctx.body?.reason ?? null }),
    ipAddress: "127.0.0.1",
    createdAt: nowIso(),
  });
  return ok({ refunded });
});

// --- مچ‌ها ---
function adminMatchRowDto(m) {
  return {
    id: m.id,
    title: m.title,
    creatorName: fullName(userById(m.creatorPlayerProfileId)),
    status: m.status,
    isActive: m.isActive,
    acceptedCount: acceptedParticipants(m.id).length + 1,
    maxPlayers: m.maxPlayers,
    hasResult: db.matchResults.has(m.id),
    startAt: m.preferredStartAt,
    clubName: m.clubId ? db.clubs.find((c) => c.id === m.clubId)?.name ?? null : null,
  };
}

route("GET", "/api/admin/matches", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const status = ctx.query.get("status") ? Number(ctx.query.get("status")) : null;
  const active = ctx.query.get("active") ? ctx.query.get("active") === "true" : null;
  const q = (ctx.query.get("q") ?? "").trim();
  let rows = db.matches.slice().reverse();
  if (status) rows = rows.filter((m) => m.status === status);
  if (active !== null) rows = rows.filter((m) => m.isActive === active);
  if (q) rows = rows.filter((m) => m.title?.includes(q) || fullName(userById(m.creatorPlayerProfileId)).includes(q));
  return ok(paged(slicePage(rows, page, pageSize).map(adminMatchRowDto), page, pageSize, rows.length));
});

route("GET", "/api/admin/matches/:id", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "مچ پیدا نشد.");
  const participants = [match.creatorPlayerProfileId, ...db.participants.filter((p) => p.matchId === match.id && p.status === 2).map((p) => p.playerProfileId)].map((id) => {
    const user = userById(id);
    const p = db.participants.find((x) => x.matchId === match.id && x.playerProfileId === id);
    return { playerProfileId: id, name: user ? fullName(user) : "", status: p?.status ?? 2, shareAmount: p?.shareAmount ?? null };
  });
  return ok({ row: adminMatchRowDto(match), participants, result: db.matchResults.get(match.id) ?? null, resultVoided: false });
});

route("POST", "/api/admin/matches/:id/deactivate", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "مچ پیدا نشد.");
  match.isActive = false;
  db.auditLogs.push({
    id: nextId("audit"),
    userId: ctx.auth.user.id,
    userName: fullName(ctx.auth.user),
    action: "match.deactivate",
    entityType: "OpenMatch",
    entityId: String(match.id),
    oldValuesJson: null, newValuesJson: null, ipAddress: "127.0.0.1", createdAt: nowIso(),
  });
  return undefined; // 204
});

route("POST", "/api/admin/matches/:id/activate", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "مچ پیدا نشد.");
  match.isActive = true;
  return undefined; // 204
});

route("POST", "/api/admin/matches/:id/result/void", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "مچ پیدا نشد.");
  db.matchResults.delete(match.id);
  return undefined; // 204
});

route("POST", "/api/admin/matches/:id/result/restore", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const match = db.matches.find((m) => m.id === Number(ctx.params.id));
  if (!match) throw problem(404, "NOT_FOUND", "مچ پیدا نشد.");
  db.matchResults.set(match.id, {
    matchId: match.id,
    winnerTeam: 1,
    players: [],
    sets: [{ teamA: 6, teamB: 4 }],
    recordedAt: nowIso(),
    canEdit: false,
    editableUntil: null,
  });
  return undefined; // 204
});

// --- مربیان ---
function adminCoachRowDto(c) {
  const user = userById(c.userId);
  return {
    id: c.id,
    userId: c.userId,
    name: c.name,
    mobile: user?.mobile ?? "",
    specialization: c.specialization,
    experienceYears: c.experienceYears,
    hourlyRate: c.hourlyRate,
    isVerified: c.isVerified,
    isActive: c.isActive,
    totalStudents: c.totalStudents,
    averageRating: c.averageRating,
  };
}

route("GET", "/api/admin/coaches", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const verified = ctx.query.get("verified") ? ctx.query.get("verified") === "true" : null;
  const active = ctx.query.get("active") ? ctx.query.get("active") === "true" : null;
  const q = (ctx.query.get("q") ?? "").trim();
  let rows = db.coaches.slice();
  if (verified !== null) rows = rows.filter((c) => c.isVerified === verified);
  if (active !== null) rows = rows.filter((c) => c.isActive === active);
  if (q) rows = rows.filter((c) => c.name.includes(q) || c.specialization.includes(q));
  return ok(paged(slicePage(rows, page, pageSize).map(adminCoachRowDto), page, pageSize, rows.length));
});

function adminCoachAction(ctx, apply) {
  requireAdmin(ctx);
  const coach = db.coaches.find((c) => c.id === Number(ctx.params.id));
  if (!coach) throw problem(404, "NOT_FOUND", "مربی پیدا نشد.");
  apply(coach);
  return undefined; // 204
}

route("POST", "/api/admin/coaches/:id/verify", ["Admin", "SuperAdmin"], (ctx) =>
  adminCoachAction(ctx, (c) => { c.isVerified = true; }));
route("POST", "/api/admin/coaches/:id/unverify", ["Admin", "SuperAdmin"], (ctx) =>
  adminCoachAction(ctx, (c) => { c.isVerified = false; }));
route("POST", "/api/admin/coaches/:id/activate", ["Admin", "SuperAdmin"], (ctx) =>
  adminCoachAction(ctx, (c) => { c.isActive = true; }));
route("POST", "/api/admin/coaches/:id/deactivate", ["Admin", "SuperAdmin"], (ctx) =>
  adminCoachAction(ctx, (c) => { c.isActive = false; }));

// --- باشگاه‌ها و زمین‌ها ---
function adminClubRowDto(club) {
  return {
    id: club.id,
    name: club.name,
    cityName: cityById.get(club.cityId)?.name ?? "",
    status: club.status,
    isActive: club.status !== 6,
    courtsCount: db.courts.filter((c) => c.clubId === club.id && c.isActive).length,
    ownerName: fullName(userById(club.ownerUserId)),
  };
}

route("GET", "/api/admin/clubs", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const status = ctx.query.get("status") ? Number(ctx.query.get("status")) : null;
  const q = (ctx.query.get("q") ?? "").trim();
  let rows = db.clubs.slice();
  if (status) rows = rows.filter((c) => c.status === status);
  if (q) rows = rows.filter((c) => c.name.includes(q));
  return ok(paged(slicePage(rows, page, pageSize).map(adminClubRowDto), page, pageSize, rows.length));
});

route("GET", "/api/admin/clubs/:clubId/courts", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const club = db.clubs.find((c) => c.id === Number(ctx.params.clubId));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  return ok(
    db.courts
      .filter((c) => c.clubId === club.id)
      .map((c) => ({ id: c.id, clubId: club.id, clubName: club.name, name: c.name, hourlyRate: c.hourlyRate, isActive: c.isActive })),
  );
});

function adminCourtAction(ctx, isActive) {
  requireAdmin(ctx);
  const court = db.courts.find((c) => c.id === Number(ctx.params.id));
  if (!court) throw problem(404, "NOT_FOUND", "زمین پیدا نشد.");
  court.isActive = isActive;
  return undefined; // 204
}

route("POST", "/api/admin/courts/:id/deactivate", ["Admin", "SuperAdmin"], (ctx) => adminCourtAction(ctx, false));
route("POST", "/api/admin/courts/:id/activate", ["Admin", "SuperAdmin"], (ctx) => adminCourtAction(ctx, true));

// --- گزارش اقدامات ---
route("GET", "/api/admin/audit", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const action = ctx.query.get("action") ?? "";
  const entityType = ctx.query.get("entityType") ?? "";
  let rows = db.auditLogs.slice().reverse();
  if (action) rows = rows.filter((l) => l.action === action);
  if (entityType) rows = rows.filter((l) => l.entityType === entityType);
  return ok(paged(slicePage(rows, page, pageSize), page, pageSize, rows.length));
});

// --- کاربران ---
function userAdminDto(u) {
  return { id: u.id, mobile: u.mobile, name: u.name, lastName: u.lastName, isActive: u.isActive, roles: u.roles };
}

route("GET", "/api/admin/users", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const q = (ctx.query.get("q") ?? "").trim();
  let rows = db.users.slice();
  if (q) rows = rows.filter((u) => u.mobile === q || fullName(u).includes(q));
  return ok(paged(slicePage(rows, page, pageSize).map(userAdminDto), page, pageSize, rows.length));
});

route("GET", "/api/admin/users/:id", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const user = userById(Number(ctx.params.id));
  if (!user) throw problem(404, "NOT_FOUND", "کاربر پیدا نشد.");
  return ok({
    ...userAdminDto(user),
    email: user.email,
    lastLoginAt: user.lastLoginAt,
    bookings: db.bookings.filter((b) => b.userId === user.id).length,
    isCoach: user.isCoach || user.roles.includes("Coach"),
    stats: playerStatsDto(user),
  });
});

route("POST", "/api/admin/users/:id/roles", ["Admin", "SuperAdmin"], (ctx) => {
  const auth = requireAdmin(ctx);
  const user = userById(Number(ctx.params.id));
  if (!user) throw problem(404, "NOT_FOUND", "کاربر پیدا نشد.");
  const role = String(ctx.body?.role ?? "");
  if (!["Player", "Coach", "ClubOwner", "Staff", "Admin", "SuperAdmin"].includes(role)) {
    throw problem(400, "INVALID_ROLE", "نقش معتبر نیست.");
  }
  if ((role === "Admin" || role === "SuperAdmin") && auth.role !== "SuperAdmin") {
    throw problem(403, "FORBIDDEN", "فقط SuperAdmin می‌تواند نقش ادمین بدهد.");
  }
  if (!user.roles.includes(role)) user.roles.push(role);
  return undefined; // 204
});

route("DELETE", "/api/admin/users/:id/roles/:role", ["Admin", "SuperAdmin"], (ctx) => {
  const auth = requireAdmin(ctx);
  const user = userById(Number(ctx.params.id));
  if (!user) throw problem(404, "NOT_FOUND", "کاربر پیدا نشد.");
  const role = ctx.params.role;
  if ((role === "Admin" || role === "SuperAdmin") && auth.role !== "SuperAdmin") {
    throw problem(403, "FORBIDDEN", "فقط SuperAdmin می‌تواند نقش ادمین را بردارد.");
  }
  if (user.roles.length <= 1) throw problem(400, "LAST_ROLE", "حذف آخرین نقش کاربر ممکن نیست.");
  user.roles = user.roles.filter((r) => r !== role);
  return undefined; // 204
});

route("POST", "/api/admin/users/:id/deactivate", ["Admin", "SuperAdmin"], (ctx) => {
  const auth = requireAdmin(ctx);
  const user = userById(Number(ctx.params.id));
  if (!user) throw problem(404, "NOT_FOUND", "کاربر پیدا نشد.");
  if (user.id === auth.user.id) throw problem(400, "SELF", "نمی‌توانید خودتان را غیرفعال کنید.");
  user.isActive = false;
  db.auditLogs.push({
    id: nextId("audit"),
    userId: auth.user.id,
    userName: fullName(auth.user),
    action: "user.deactivate",
    entityType: "User",
    entityId: String(user.id),
    oldValuesJson: null, newValuesJson: null, ipAddress: "127.0.0.1", createdAt: nowIso(),
  });
  return undefined; // 204
});

route("POST", "/api/admin/users/:id/activate", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const user = userById(Number(ctx.params.id));
  if (!user) throw problem(404, "NOT_FOUND", "کاربر پیدا نشد.");
  user.isActive = true;
  return undefined; // 204
});

// --- اجاره‌دهندگان و ویژه‌سازی ---
route("GET", "/api/admin/rental-owners", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const { page, pageSize } = pageParams(ctx.query);
  const verified = ctx.query.get("verified") ? ctx.query.get("verified") === "true" : null;
  let rows = db.rentalOwners.slice();
  if (verified !== null) rows = rows.filter((r) => r.isVerified === verified);
  return ok(
    paged(
      slicePage(rows, page, pageSize).map((r) => {
        const user = userById(r.userId);
        return {
          id: r.id,
          userId: r.userId,
          ownerName: user ? fullName(user) : "",
          mobile: user?.mobile ?? "",
          businessName: r.businessName,
          contactNumber: r.contactNumber,
          isVerified: r.isVerified,
        };
      }),
      page,
      pageSize,
      rows.length,
    ),
  );
});

route("POST", "/api/admin/rental-owners/:id/approve", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const owner = db.rentalOwners.find((r) => r.id === Number(ctx.params.id));
  if (!owner) throw problem(404, "NOT_FOUND", "درخواست پیدا نشد.");
  owner.isVerified = true;
  return undefined; // 204
});

route("POST", "/api/admin/rental-owners/:id/revoke", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const owner = db.rentalOwners.find((r) => r.id === Number(ctx.params.id));
  if (!owner) throw problem(404, "NOT_FOUND", "درخواست پیدا نشد.");
  owner.isVerified = false;
  return undefined; // 204
});

route("PUT", "/api/admin/featured/clubs/:clubId", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const club = db.clubs.find((c) => c.id === Number(ctx.params.clubId));
  if (!club) throw problem(404, "NOT_FOUND", "باشگاه پیدا نشد.");
  club.isFeatured = ctx.query.get("value") !== "false";
  return undefined; // 204
});

route("PUT", "/api/admin/featured/courts/:courtId", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const court = db.courts.find((c) => c.id === Number(ctx.params.courtId));
  if (!court) throw problem(404, "NOT_FOUND", "زمین پیدا نشد.");
  court.isFeatured = ctx.query.get("value") !== "false";
  return undefined; // 204
});

// --- منابع بیرونی ---
route("GET", "/api/admin/external-sources", ["Admin", "SuperAdmin"], () => ok(db.externalSources));

route("POST", "/api/admin/external-sources/:id/enable", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const source = db.externalSources.find((s) => s.id === Number(ctx.params.id));
  if (!source) throw problem(404, "NOT_FOUND", "منبع پیدا نشد.");
  source.isEnabled = true;
  return ok(source);
});

route("POST", "/api/admin/external-sources/:id/disable", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const source = db.externalSources.find((s) => s.id === Number(ctx.params.id));
  if (!source) throw problem(404, "NOT_FOUND", "منبع پیدا نشد.");
  source.isEnabled = false;
  return ok(source);
});

route("POST", "/api/admin/external-sources/:id/sync", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const source = db.externalSources.find((s) => s.id === Number(ctx.params.id));
  if (!source) throw problem(404, "NOT_FOUND", "منبع پیدا نشد.");
  if (!source.isEnabled) throw problem(409, "SOURCE_DISABLED", "ابتدا منبع را روشن کنید");
  source.syncState = 2;
  source.lastSyncStartedAt = nowIso();
  source.lastSyncFinishedAt = nowIso();
  source.lastSyncMessage = "هم‌گام‌سازی ماک با موفقیت انجام شد.";
  return undefined; // 204
});

// --- اسلایدهای صفحه‌ی اصلی ---
function adminSlideDto(s) {
  return {
    id: s.id,
    title: s.title,
    subtitle: s.subtitle,
    imageUrl: s.imageUrl,
    linkUrl: s.linkUrl,
    buttonText: s.buttonText,
    displayOrder: s.displayOrder,
    isActive: s.isActive,
    startsAt: s.startsAt,
    endsAt: s.endsAt,
  };
}

route("GET", "/api/admin/home-slides", ["Admin", "SuperAdmin"], () =>
  ok(db.slides.slice().sort((a, b) => a.displayOrder - b.displayOrder).map(adminSlideDto)),
);

route("POST", "/api/admin/home-slides", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const dto = ctx.body ?? {};
  if (!dto.imageUrl?.startsWith("/uploads/")) throw problem(400, "INVALID_IMAGE_URL", "عکس باید از طریق آپلود فیکسه ثبت شود.");
  const slide = {
    id: nextId("slide"),
    title: String(dto.title ?? "اسلاید"),
    subtitle: dto.subtitle ?? null,
    imageUrl: dto.imageUrl,
    linkUrl: dto.linkUrl ?? null,
    buttonText: dto.buttonText ?? null,
    displayOrder: Number(dto.displayOrder ?? 0),
    isActive: Boolean(dto.isActive ?? true),
    startsAt: dto.startsAt ?? null,
    endsAt: dto.endsAt ?? null,
  };
  db.slides.push(slide);
  return created(adminSlideDto(slide));
});

route("PUT", "/api/admin/home-slides/:id", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const slide = db.slides.find((s) => s.id === Number(ctx.params.id));
  if (!slide) throw problem(404, "NOT_FOUND", "اسلاید پیدا نشد.");
  Object.assign(slide, {
    title: ctx.body?.title ?? slide.title,
    subtitle: ctx.body?.subtitle ?? slide.subtitle,
    imageUrl: ctx.body?.imageUrl ?? slide.imageUrl,
    linkUrl: ctx.body?.linkUrl ?? slide.linkUrl,
    buttonText: ctx.body?.buttonText ?? slide.buttonText,
    displayOrder: ctx.body?.displayOrder ?? slide.displayOrder,
    isActive: ctx.body?.isActive ?? slide.isActive,
    startsAt: ctx.body?.startsAt ?? slide.startsAt,
    endsAt: ctx.body?.endsAt ?? slide.endsAt,
  });
  return ok(adminSlideDto(slide));
});

route("DELETE", "/api/admin/home-slides/:id", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const idx = db.slides.findIndex((s) => s.id === Number(ctx.params.id));
  if (idx !== -1) db.slides.splice(idx, 1);
  return undefined; // 204
});

// --- کلیدهای هوش مصنوعی ---
route("GET", "/api/admin/ai/scopes", ["Admin", "SuperAdmin"], () => ok(db.aiScopes));

route("GET", "/api/admin/ai/keys", ["Admin", "SuperAdmin"], () =>
  ok(db.aiKeys.map((k) => ({ ...k, isEffective: !k.isRevoked && Date.parse(k.expiresAt) > Date.now() }))),
);

route("POST", "/api/admin/ai/keys", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const dto = ctx.body ?? {};
  if (!dto.name || dto.name.trim().length < 2) throw problem(400, "INVALID_NAME", "نام کلید لازم است.");
  const expiresInHours = Math.min(2160, Math.max(1, Number(dto.expiresInHours ?? 24)));
  const scopes = (dto.scopes ?? []).map((s) => ({ scope: String(s.scope), mode: Number(s.mode ?? 1) }));
  if (!scopes.length) throw problem(400, "NO_SCOPES", "حداقل یک دسترسی لازم است.");
  const id = nextId("aiKey");
  const key = `fxai_${crypto.randomBytes(18).toString("hex")}`;
  const record = {
    id,
    name: dto.name.trim(),
    keyPrefix: key.slice(0, 8),
    createdAt: nowIso(),
    expiresAt: new Date(Date.now() + expiresInHours * 3600000).toISOString(),
    lastUsedAt: null,
    isRevoked: false,
    scopes,
  };
  db.aiKeys.push(record);
  return created({ key, info: { ...record, isEffective: true } });
});

route("POST", "/api/admin/ai/keys/:id/revoke", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const record = db.aiKeys.find((k) => k.id === Number(ctx.params.id));
  if (!record) throw problem(404, "NOT_FOUND", "کلید پیدا نشد.");
  record.isRevoked = true;
  return undefined; // 204
});

route("GET", "/api/admin/ai/approvals", ["Admin", "SuperAdmin"], () => ok(db.aiApprovals));

route("POST", "/api/admin/ai/approvals/:id/approve", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const approval = db.aiApprovals.find((a) => a.id === Number(ctx.params.id));
  if (!approval) throw problem(404, "NOT_FOUND", "درخواست پیدا نشد.");
  approval.status = 2;
  approval.resultMessage = "توسط ادمین تأیید و اجرا شد.";
  return undefined; // 204
});

route("POST", "/api/admin/ai/approvals/:id/reject", ["Admin", "SuperAdmin"], (ctx) => {
  requireAdmin(ctx);
  const approval = db.aiApprovals.find((a) => a.id === Number(ctx.params.id));
  if (!approval) throw problem(404, "NOT_FOUND", "درخواست پیدا نشد.");
  approval.status = 3;
  approval.resultMessage = ctx.body?.reason ?? "رد شد.";
  return undefined; // 204
});

// ==================================================================
// آپلود عکس — /api/uploads/{kind}
// ==================================================================

const UPLOAD_KINDS = {
  avatar: { folder: "Profiles", roles: null },
  listing: { folder: "Listings", roles: null },
  slide: { folder: "Slides", roles: ["Admin", "SuperAdmin"] },
  club: { folder: "Clubs", roles: ["ClubOwner", "Admin", "SuperAdmin"] },
  court: { folder: "Courts", roles: ["ClubOwner", "Admin", "SuperAdmin"] },
  product: { folder: "Products", roles: ["ClubOwner", "Admin", "SuperAdmin"] },
};

route("POST", "/api/uploads/:kind", "auth", async (ctx) => {
  const auth = requireAuth(ctx);
  const rule = UPLOAD_KINDS[ctx.params.kind];
  if (!rule) throw problem(400, "INVALID_UPLOAD_KIND", "نوع آپلود معتبر نیست.");
  if (rule.roles && !rule.roles.includes(auth.role)) {
    throw problem(403, "FORBIDDEN", "اجازه‌ی آپلود این نوع عکس را ندارید.");
  }
  const file = ctx.form?.files?.find((f) => f.field === "file") ?? ctx.form?.files?.[0];
  if (!file) throw problem(400, "INVALID_IMAGE", "فایل عکس معتبر نیست؛ فقط JPG، PNG یا WebP تا ۵ مگابایت");
  if (file.data.length > 5 * 1024 * 1024) throw problem(400, "INVALID_IMAGE", "حجم عکس بیشتر از ۵ مگابایت است.");
  // ماک: بجای تبدیل واقعی، یکی از عکس‌های نمونه‌ی واقعی (به‌صورت قطعی بر اساس محتوا) سرو می‌شود
  // (پارتیشن webp واقعی لازم است چون مسیر نمایش فرانت Content-Type را image/webp می‌فرستد)
  const hex = crypto.createHash("sha256").update(file.data).digest("hex").slice(0, 32);
  const path = `/uploads/${rule.folder}/${hex}.webp`;
  const idx = crypto.createHash("md5").update(file.data).digest()[0];
  const bank = rule.folder === "Profiles" ? seedImages.avatar : rule.folder === "Products" ? seedImages.product : seedImages.scene;
  uploads.set(path, bank[idx % bank.length]);
  return ok({ url: path });
});

// ==================================================================
// درگاه پرداخت ماک
// ==================================================================

route("GET", "/api/payments/callback", "public", (ctx) => {
  const authority = ctx.query.get("authority") ?? "";
  const okStatus = (ctx.query.get("status") ?? "").toUpperCase() === "OK";

  // authority به شکل MOCK<purpose><paymentId> یا برای شارژ: MOCKtopup<topUpId>
  const match = /^MOCK(booking|match|topup|order)(\d+)$/.exec(authority);
  if (!match) {
    return { __redirect: resultUrl("unknown", 0, false) };
  }
  const [, purpose, idText] = match;
  const id = Number(idText);

  if (purpose === "topup") {
    const topup = db.topups.find((t) => t.id === id);
    if (!topup) return { __redirect: resultUrl("unknown", 0, false) };
    if (topup.status === 1) {
      if (okStatus) {
        topup.status = 2;
        const wallet = db.wallets.get(topup.userId);
        wallet.balance += topup.amount;
        db.ledger.push({
          id: nextId("ledger"),
          userId: topup.userId,
          type: 1,
          direction: 1,
          amount: topup.amount,
          balanceAfter: wallet.balance,
          description: "شارژ کیف پول از درگاه",
          createdAt: nowIso(),
        });
      } else {
        topup.status = 3;
      }
    }
    return { __redirect: resultUrl("topup", topup.id, topup.status === 2) };
  }

  const payment = db.payments.find((p) => p.id === id && p.purpose === purpose);
  if (!payment) return { __redirect: resultUrl("unknown", 0, false) };
  settleGatewayPayment(payment, okStatus);
  // برای رزرو، شناسه‌ی رزرو برگردانده می‌شود تا صفحه‌ی نتیجه به /bookings/{id} وصل شود
  return { __redirect: resultUrl(purpose, payment.refId, payment.status === 2) };
});

// ------------------------------------------------------------------
// سرور HTTP
// ------------------------------------------------------------------

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
  });
  res.end(payload);
}

function sendProblem(res, status, code, message) {
  sendJson(res, status, {
    status,
    title: message,
    type: `https://padelclub.app/errors/${code.toLowerCase().replace(/_/g, "-")}`,
    code,
    traceId: traceId(),
  });
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);

  // CORS برای درخواست‌های از مبدا دیگر (پیش‌فرض لازم نیست ولی محض احتیاط)
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
    });
    res.end();
    return;
  }

  // فایل‌های آپلودشده: /uploads/<Folder>/<file>
  if (req.method === "GET" && url.pathname.startsWith("/uploads/")) {
    // اگر فایل آپلودشده نبود، یکی از عکس‌های نمونه (قطعی بر اساس مسیر) سرو می‌شود
    const buffer = uploads.get(url.pathname) ?? seedImageFor(url.pathname);
    if (buffer) {
      res.writeHead(200, {
        "Content-Type": "image/webp",
        "Content-Length": buffer.length,
        "Cache-Control": "public, max-age=31536000, immutable",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(buffer);
    } else {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
    }
    return;
  }

  // صفحه‌ی درگاه ماک: /mock-pay/<purpose>/<id>
  const mockPayMatch = /^\/(?:api\/)?mock-pay\/(booking|match|topup|order)\/(\d+)$/.exec(url.pathname);
  if (req.method === "GET" && mockPayMatch) {
    // مسیر ممکن است از طریق پروکسی BFF (با پیشوند /api) یا مستقیم باز شود
    const [, purpose, id] = mockPayMatch;
    const authority = `MOCK${purpose}${id}`;
    const successHref = `/api/proxy/payments/callback?authority=${authority}&status=OK`;
    const failHref = `/api/proxy/payments/callback?authority=${authority}&status=NOK`;
    const purposeText = { booking: "رزرو زمین", match: "سهم بازی", topup: "شارژ کیف پول", order: "پرداخت سفارش" }[purpose];
    const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>درگاه پرداخت ماک فیکسه</title>
<style>
  body { font-family: system-ui, sans-serif; background: #f0f5f1; color: #1a2e23; display: flex; min-height: 100vh; align-items: center; justify-content: center; margin: 0; }
  .card { background: #fff; border-radius: 16px; box-shadow: 0 12px 40px rgba(0,0,0,.08); padding: 32px; max-width: 420px; width: 90%; text-align: center; }
  h1 { font-size: 20px; margin: 12px 0; }
  p { color: #5a6b61; font-size: 14px; line-height: 1.9; }
  .row { display: flex; gap: 12px; margin-top: 20px; }
  a { flex: 1; text-decoration: none; border-radius: 10px; padding: 12px; font-weight: 700; font-size: 14px; }
  .ok { background: #1e7a46; color: #fff; }
  .nok { background: #eef2ef; color: #33473c; }
</style>
</head>
<body>
  <div class="card">
    <div style="font-size:44px">🟢</div>
    <h1>درگاه پرداخت ماک (دمو)</h1>
    <p>این صفحه جایگزین درگاه بانکی برای دموی فیکسه است.<br>نوع پرداخت: <strong>${purposeText}</strong> · شناسه: <strong dir="ltr">${id}</strong></p>
    <div class="row">
      <a class="ok" href="${successHref}">پرداخت موفق</a>
      <a class="nok" href="${failHref}">پرداخت ناموفق</a>
    </div>
    <p style="margin-top:16px; font-size:12px">پس از ۵ ثانیه به‌صورت خودکار به گزینه‌ی «پرداخت موفق» می‌روید.</p>
  </div>
  <script>setTimeout(function () { window.location.href = ${JSON.stringify(successHref)}; }, 5000);</script>
</body>
</html>`;
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
    return;
  }

  // پیدا کردن مسیر در جدول
  let matched = null;
  let params = null;
  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = r.regex.exec(url.pathname);
    if (m) {
      matched = r;
      params = {};
      r.names.forEach((name, i) => (params[name] = decodeURIComponent(m[i + 1])));
      break;
    }
  }

  try {
    if (!matched) {
      sendProblem(res, 404, "NOT_FOUND", "مسیر مورد نظر پیدا نشد");
      return;
    }

    const auth = authContext(req);
    const ctx = {
      req,
      res,
      params,
      query: url.searchParams,
      auth,
      body: null,
      form: null,
    };

    // بدنه‌ی JSON یا multipart
    if (req.method === "POST" || req.method === "PUT" || req.method === "PATCH") {
      const raw = await readRawBody(req);
      const contentType = req.headers["content-type"] ?? "";
      if (contentType.includes("multipart/form-data")) {
        ctx.form = parseMultipart(raw, contentType) ?? { fields: {}, files: [] };
      } else if (raw.length > 0) {
        try {
          ctx.body = JSON.parse(raw.toString("utf8"));
        } catch {
          ctx.body = {};
        }
      }
    }

    // بررسی دسترسی
    if (matched.access !== "public") {
      if (!auth) {
        sendProblem(res, 401, "UNAUTHORIZED", "برای این کار باید وارد شوید.");
        return;
      }
      if (Array.isArray(matched.access) && !matched.access.includes(auth.role)) {
        sendProblem(res, 403, "FORBIDDEN", "اجازه‌ی انجام این کار را ندارید.");
        return;
      }
    }

    const result = await matched.handler(ctx);
    if (result && result.__redirect) {
      res.writeHead(302, { Location: result.__redirect });
      res.end();
      return;
    }
    if (result === undefined || result === null) {
      res.writeHead(204, { "Access-Control-Allow-Origin": "*" });
      res.end();
      return;
    }
    const status = result.__status ?? 200;
    sendJson(res, status, result.body ?? result);
    console.log(`${req.method} ${url.pathname} -> ${status} (${Date.now() - started}ms)`);
  } catch (error) {
    if (error instanceof ProblemError) {
      sendProblem(res, error.status, error.code, error.message);
      console.log(`${req.method} ${url.pathname} -> ${error.status} ${error.code}`);
    } else {
      console.error(`${req.method} ${url.pathname} -> 500`, error);
      sendProblem(res, 500, "INTERNAL", "خطای داخلی سرور ماک");
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`سرور ماک «فیکسه» روی http://${HOST}:${PORT} اجرا شد`);
  console.log("کاربران دمو: player 09120000001 / owner 09120000010 / coach 09120000020 / admin 09120000000 — رمز همه: 12345678");
});
