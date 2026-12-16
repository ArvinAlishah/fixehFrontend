// داده‌های نمونه‌ی سرور ماک «فیکسه» — همه‌ی محتوا فارسی و واقعی است.
// این فایل فقط داده می‌سازد؛ منطق HTTP در server.mjs است.

import { solidWebp, colorFromString } from "./webp.mjs";

// ---------------------------------------------------------------
// ابزار زمان: همه‌ی زمان‌ها UTC (با پسوند Z) هستند، مثل بک‌اند واقعی.
// تهران UTC+3:30 است؛ ساعت اسلات‌های تهران در UTC معادل (ساعت - 4):30 است.
// ---------------------------------------------------------------

export const TEHRAN_OFFSET_MS = 3.5 * 3600 * 1000;

export function nowIso() {
  return new Date().toISOString();
}

/** کلید تاریخ «امروز» تهران به شکل YYYY-MM-DD */
export function tehranDateKey(offsetDays = 0) {
  const d = new Date(Date.now() + TEHRAN_OFFSET_MS + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

/** ساعت h تهران در روز «امروز + offsetDays» به‌صورت ISO UTC */
export function tehranHourIso(offsetDays, hour) {
  const dateKey = tehranDateKey(offsetDays);
  const utcHour = hour - 4; // تهران ۸ صبح = ۴:۳۰ زولو
  return `${dateKey}T${String(utcHour).padStart(2, "0")}:30:00Z`;
}

/** تبدیل تاریخ شمسی‌نما لازم نیست؛ فقط تاریخ کلیدی برای هش اسلات */
function hashCode(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) & 0x7fffffff;
  return h;
}

// ساعت شروع اسلات‌ها: ۸ صبح تا ۲۳ (پایان آخرین اسلات ۲۴)
export const SLOT_HOURS = Array.from({ length: 16 }, (_, i) => i + 8);

/**
 * اسلات آزاد است یا نه؟ قطعی (deterministic) بر اساس زمین/تاریخ/ساعت تا
 * رندر سمت سرور و کلاینت با هم بخوانند؛ ~۷۰٪ اسلات‌ها آزادند.
 */
export function slotFree(courtId, dateKey, hour) {
  return hashCode(`${courtId}|${dateKey}|${hour}`) % 10 < 7;
}

/** قیمت اسلات؛ عصرها (۱۹ به بعد) ۲۰٪ گران‌تر است */
export function slotPrice(hourlyRate, hour) {
  const price = hour >= 19 ? Math.round((hourlyRate * 1.2) / 1000) * 1000 : hourlyRate;
  return price;
}

/** همه‌ی اسلات‌های یک زمین در یک تاریخ */
export function slotsForDate(court, dateKey) {
  const nowMs = Date.now();
  return SLOT_HOURS.map((hour) => {
    const startTime = `${dateKey}T${String(hour - 4).padStart(2, "0")}:30:00Z`;
    const endTime = `${dateKey}T${String(hour - 3).padStart(2, "0")}:30:00Z`;
    const available = slotFree(court.id, dateKey, hour) && Date.parse(startTime) > nowMs + 60 * 60 * 1000;
    return { startTime, endTime, price: slotPrice(court.hourlyRate, hour), available };
  });
}

// ---------------------------------------------------------------
// عکس‌های نمونه (WebP تک‌پیکسلی تولیدشده در حافظه) + نگاشت مسیرها
// ---------------------------------------------------------------

export const uploads = new Map(); // "/uploads/<Folder>/<hash>.webp" -> Buffer

let imageSeq = 0;
function seedImage(folder, color, salt) {
  const hex = Buffer.from(`img-${salt}-${imageSeq++}-${hashCode(salt)}`)
    .toString("hex")
    .slice(0, 32)
    .padEnd(32, "0");
  const path = `/uploads/${folder}/${hex}.webp`;
  uploads.set(path, color);
  return path;
}

function avatarUrl(name) {
  return seedImage("Profiles", colorFromString(name), `avatar-${name}`);
}

// ---------------------------------------------------------------
// داده‌های اصلی
// ---------------------------------------------------------------

// استان‌ها و شهرها (شناسه‌ها مثل بک‌اند: استان -> شهرها)
const provinces = [
  { id: 1, name: "تهران" },
  { id: 2, name: "البرز" },
  { id: 3, name: "اصفهان" },
  { id: 4, name: "فارس" },
  { id: 5, name: "خراسان رضوی" },
];

const cities = [
  { id: 1, name: "تهران", provinceId: 1 },
  { id: 2, name: "کرج", provinceId: 2 },
  { id: 3, name: "اصفهان", provinceId: 3 },
  { id: 4, name: "شیراز", provinceId: 4 },
  { id: 5, name: "مشهد", provinceId: 5 },
];

export const cityById = new Map(cities.map((c) => [c.id, c]));

// کاربران؛ password هرچیزی غیرخالی پذیرفته می‌شود (دمو)
// شناسه‌ی پروفایل بازیکن = شناسه‌ی کاربر تا نگاشت ساده بماند
const users = [
  {
    id: 1, mobile: "09120000000", password: "12345678", name: "مدیر", lastName: "فیکسه",
    gender: 1, cityId: 1, provinceId: 1, roles: ["Admin"], isActive: true, isCoach: false,
    lastLoginAt: nowIso(), email: null, description: null, skillLevel: null, status: 1,
    dominantHand: null, preferredSide: null, avatarUrl: avatarUrl("مدیر فیکسه"),
  },
  {
    id: 2, mobile: "09120000001", password: "12345678", name: "علی", lastName: "رضایی",
    gender: 1, cityId: 1, provinceId: 1, roles: ["Player"], isActive: true, isCoach: false,
    lastLoginAt: nowIso(), email: "ali@example.com",
    description: "بازیکن پدل؛ آخر هفته‌ها شیراز هم بازی می‌کنم.",
    skillLevel: 3, status: 4, dominantHand: 1, preferredSide: 2,
    avatarUrl: avatarUrl("علی رضایی"),
  },
  {
    id: 3, mobile: "09120000002", password: "12345678", name: "سارا", lastName: "محمدی",
    gender: 2, cityId: 1, provinceId: 1, roles: ["Player"], isActive: true, isCoach: false,
    lastLoginAt: nowIso(), email: null,
    description: "عاشق پدل هستم؛ ترجیحاً بازیهای صبح.",
    skillLevel: 2, status: 1, dominantHand: 2, preferredSide: 1,
    avatarUrl: avatarUrl("سارا محمدی"),
  },
  {
    id: 4, mobile: "09120000003", password: "12345678", name: "رضا", lastName: "کریمی",
    gender: 1, cityId: 2, provinceId: 2, roles: ["Player"], isActive: true, isCoach: false,
    lastLoginAt: nowIso(), email: null, description: "اهل کرجم؛ برای بازی تا تهران هم می‌آیم.",
    skillLevel: 3, status: 4, dominantHand: 1, preferredSide: 3,
    avatarUrl: avatarUrl("رضا کریمی"),
  },
  {
    id: 5, mobile: "09120000004", password: "12345678", name: "نگار", lastName: "احمدی",
    gender: 2, cityId: 5, provinceId: 5, roles: ["Player"], isActive: true, isCoach: false,
    lastLoginAt: nowIso(), email: null, description: null, skillLevel: 2, status: 1,
    dominantHand: null, preferredSide: null, avatarUrl: avatarUrl("نگار احمدی"),
  },
  {
    id: 6, mobile: "09120000005", password: "12345678", name: "امیر", lastName: "حسینی",
    gender: 1, cityId: 3, provinceId: 3, roles: ["Player"], isActive: true, isCoach: false,
    lastLoginAt: nowIso(), email: null, description: null, skillLevel: 4, status: 4,
    dominantHand: 1, preferredSide: 2, avatarUrl: avatarUrl("امیر حسینی"),
  },
  {
    id: 10, mobile: "09120000010", password: "12345678", name: "حسین", lastName: "باشگاه‌دار",
    gender: 1, cityId: 1, provinceId: 1, roles: ["ClubOwner", "Player"], isActive: true, isCoach: false,
    lastLoginAt: nowIso(), email: "hossein@aftabpadel.ir",
    description: "مدیریت باشگاه پدل آفتاب؛ از ۱۳۹۶ در این زمینه هستیم.",
    skillLevel: 3, status: 1, dominantHand: 1, preferredSide: 1,
    avatarUrl: avatarUrl("حسین باشگاه‌دار"),
  },
  {
    id: 20, mobile: "09120000020", password: "12345678", name: "مهدی", lastName: "مربیان",
    gender: 1, cityId: 1, provinceId: 1, roles: ["Coach", "Player"], isActive: true, isCoach: true,
    lastLoginAt: nowIso(), email: "coach@padel.ir",
    description: "مربی رسمی فدراسیون؛ تمرین خصوصی و گروهی.",
    skillLevel: 5, status: 1, dominantHand: 1, preferredSide: 1,
    avatarUrl: avatarUrl("مهدی مربیان"),
  },
];

// کیف پول هر کاربر
const wallets = new Map(); // userId -> { balance, lockedBalance }
for (const u of users) wallets.set(u.id, { balance: 0, lockedBalance: 0 });
wallets.get(2).balance = 2500000; // علی رضایی
wallets.get(3).balance = 1800000; // سارا
wallets.get(10).balance = 0;

// ---------------------------------------------------------------
// باشگاه‌ها و زمین‌ها (همه تأییدشده) — مالک: حسین (id 10)
// ---------------------------------------------------------------

const clubs = [
  {
    id: 1, name: "باشگاه پدل آفتاب", description: "بزرگ‌ترین مجموعه‌ی پدل شمال تهران با ۳ زمین استاندارد، کافه و رختکن.",
    establishmentYear: 1398, cityId: 1, address: "تهران، بلوار فردوس، خیابان گلستان، پلاک ۱۲",
    phoneNumber: "02144556677", latitude: 35.7648, longitude: 51.3698,
    status: 3, ownerUserId: 10, isActive: true, isFeatured: true,
    tags: ["پارکینگ", "رختکن", "کافه", "نورپردازی", "مدرسه‌ی پدل"],
  },
  {
    id: 2, name: "پدل سنتر اصفهان", description: "دو زمین سرپوشیده با چمن مصنوعی نسل جدید؛ نزدیک به سی‌وسه‌پل.",
    establishmentYear: 1400, cityId: 3, address: "اصفهان، خیابان ملک‌صنعت، کوچه‌ی نخل، پلاک ۴",
    phoneNumber: "03136665544", latitude: 32.6420, longitude: 51.6676,
    status: 3, ownerUserId: 10, isActive: true, isFeatured: true,
    tags: ["سقف دار", "رختکن", "پارکینگ"],
  },
  {
    id: 3, name: "اکادمی پدل الوند", description: "اکادمی تخصصی پدل در کرج با مربیان دارای مدرک فدراسیون.",
    establishmentYear: 1401, cityId: 2, address: "کرج، عظیمیه، بلوار طالقانی، سالن ورزشی الوند",
    phoneNumber: "02634445566", latitude: 35.8355, longitude: 50.9915,
    status: 3, ownerUserId: 10, isActive: true, isFeatured: false,
    tags: ["آکادمی", "نورپردازی", "کافه"],
  },
  {
    id: 4, name: "پدل کلاب مشهد", description: "محیط دوستانه برای بازیکنان مشهدی؛ برگزارکننده‌ی لیگ هفتگی پدل.",
    establishmentYear: 1399, cityId: 5, address: "مشهد، بلوار وکیل‌آباد، بین وکیل‌آباد ۱۵ و ۱۷",
    phoneNumber: "05138887766", latitude: 36.3182, longitude: 59.5437,
    status: 3, ownerUserId: 10, isActive: true, isFeatured: false,
    tags: ["پارکینگ", "رختکن", "لیگ هفتگی"],
  },
];

// زمین‌ها؛ features فارسی و از پیش تعریف‌شده‌ی فرانت
const courts = [
  { id: 1, clubId: 1, name: "زمین شماره ۱ (اصلی)", description: "زمین اصلی با نورپردازی مسابقه‌ای؛ مناسب بازی رسمی.", hourlyRate: 450000, minimumBookingPayment: 100000, features: ["نورپردازی", "سقف دار", "چمن مصنوعی"], isActive: true, isFeatured: true },
  { id: 2, clubId: 1, name: "زمین شماره ۲", description: "زمین میانی؛ مناسب بازی دوستانه و تمرین.", hourlyRate: 380000, minimumBookingPayment: 80000, features: ["نورپردازی", "چمن مصنوعی"], isActive: true, isFeatured: false },
  { id: 3, clubId: 1, name: "زمین شماره ۳", description: "زمین تمرینی مدرسه‌ی پدل با دیوار کنار زمین.", hourlyRate: 320000, minimumBookingPayment: 60000, features: ["چمن مصنوعی"], isActive: true, isFeatured: false },
  { id: 4, clubId: 2, name: "زمین کاشان", description: "زمین سرپوشیده با تهویه‌ی مطبوع.", hourlyRate: 350000, minimumBookingPayment: 70000, features: ["سقف دار", "تهویه"], isActive: true, isFeatured: true },
  { id: 5, clubId: 2, name: "زمین زاینده‌رود", description: "مناسب بازیهای دونفره‌ی حرفه‌ای.", hourlyRate: 300000, minimumBookingPayment: 60000, features: ["سقف دار"], isActive: true, isFeatured: false },
  { id: 6, clubId: 2, name: "زمین کوچک (مینی پدل)", description: "زمین کوچک‌تر برای کودکان و تمرین.", hourlyRate: 250000, minimumBookingPayment: 50000, features: ["سقف دار"], isActive: true, isFeatured: false },
  { id: 7, clubId: 3, name: "زمین الوند ۱", description: "زمین اصلی اکادمی.", hourlyRate: 300000, minimumBookingPayment: 60000, features: ["نورپردازی", "چمن مصنوعی"], isActive: true, isFeatured: true },
  { id: 8, clubId: 3, name: "زمین الوند ۲", description: "زمین دوم اکادمی؛ مناسب کلاس‌های گروهی.", hourlyRate: 280000, minimumBookingPayment: 60000, features: ["نورپردازی"], isActive: true, isFeatured: false },
  { id: 9, clubId: 4, name: "زمین رضوی", description: "زمین اصلی پدل کلاب مشهد.", hourlyRate: 260000, minimumBookingPayment: 50000, features: ["نورپردازی", "رختکن"], isActive: true, isFeatured: false },
  { id: 10, clubId: 4, name: "زمین طوس", description: "زمین دوم؛ میزپینگ‌پانگ و رختکن در کنار زمین.", hourlyRate: 250000, minimumBookingPayment: 50000, features: ["نورپردازی"], isActive: true, isFeatured: false },
];

// عکس‌های باشگاه‌ها (دو عکس در هر باشگاه؛ اولین عکس کاور است)
for (const club of clubs) {
  club.images = [
    { imageUrl: seedImage("Clubs", solidWebp(0x1b, 0x5e, 0x20), `club-${club.id}-a`), isMain: true, displayOrder: 0 },
    { imageUrl: seedImage("Clubs", solidWebp(0x2e, 0x7d, 0x32), `club-${club.id}-b`), isMain: false, displayOrder: 1 },
  ];
}
// عکس هر زمین
for (const court of courts) {
  court.images = [
    { imageUrl: seedImage("Courts", colorFromString(`court-${court.id}`), `court-${court.id}`), isMain: true, displayOrder: 0 },
  ];
}

// امکانات پیوستنی (Extras) — باشگاه آفتاب
const extras = [
  { id: 1, clubId: 1, name: "کراکت راکت", description: "اجاره‌ی راکت حرفه‌ای برای یک ساعت", pricingType: 1, price: 150000, isActive: true },
  { id: 2, clubId: 1, name: "توپ مچ", description: "توپ مچ پدل (سه‌تایی)", pricingType: 1, price: 80000, isActive: true },
  { id: 3, clubId: 1, name: "مدرس خصوصی", description: "همراهی مربی در طول بازی (هر نفر)", pricingType: 2, price: 300000, isActive: true },
];

// نظرات باشگاه/زمین؛ rating 1..5
const clubReviews = [
  { id: 1, clubId: null, courtId: 1, userId: 3, rating: 5, comment: "زمین فوق‌العاده و نورپردازی عالی؛ حتماً دوباره می‌آیم.", reply: "ممنون از لطفتان!", createdAt: nowIso() },
  { id: 2, clubId: null, courtId: 1, userId: 4, rating: 4, comment: "قیمت مناسب بود ولی پارکینگ شلوغ.", reply: null, createdAt: nowIso() },
  { id: 3, clubId: 1, courtId: null, userId: 6, rating: 5, comment: "برنامه‌ریزی سانس‌ها دقیق و کارمندان محترم.", reply: null, createdAt: nowIso() },
  { id: 4, clubId: 1, courtId: null, userId: 2, rating: 4, comment: "کافه‌ی خوبی دارد؛ برای بعد از بازی عالیه.", reply: null, createdAt: nowIso() },
  { id: 5, clubId: 2, courtId: null, userId: 2, rating: 5, comment: "بهترین زمین‌های اصفهان بدون شک.", reply: null, createdAt: nowIso() },
  { id: 6, clubId: 3, courtId: null, userId: 5, rating: 5, comment: "مربی‌های اکادمی الوند فوق‌العاده‌اند.", reply: null, createdAt: nowIso() },
  { id: 7, clubId: 4, courtId: null, userId: 3, rating: 4, comment: "جای خوبی برای بازی هفتگی است.", reply: null, createdAt: nowIso() },
];

// ---------------------------------------------------------------
// بازی‌های باز (مچ‌ها)
// ---------------------------------------------------------------

const matches = [
  {
    id: 1, title: "جمعه پدلی شمیران", description: "دو ساعت بازی سطح متوسط؛ بعدش قهوه!",
    visibility: 1, joinMode: 1, unfilledPolicy: 1, costSplitType: 1, totalCost: 450000,
    requiredPlayersCount: 3, minPlayers: 2, maxPlayers: 4,
    registrationDeadline: tehranHourIso(2, 12), paymentDeadline: tehranHourIso(2, 18),
    preferredStartAt: tehranHourIso(3, 18), preferredEndAt: tehranHourIso(3, 20),
    cityId: 1, clubId: 1, creatorPlayerProfileId: 3, status: 2, isActive: true,
    rule: null, createdAt: nowIso(),
  },
  {
    id: 2, title: "مچ عصرانه اصفهان", description: "یک بازی دونفره یا چهارنفره؛ هرکی اومد.",
    visibility: 1, joinMode: 1, unfilledPolicy: 1, costSplitType: 1, totalCost: 350000,
    requiredPlayersCount: 3, minPlayers: 2, maxPlayers: 4,
    registrationDeadline: tehranHourIso(1, 12), paymentDeadline: null,
    preferredStartAt: tehranHourIso(2, 17), preferredEndAt: tehranHourIso(2, 19),
    cityId: 3, clubId: 2, creatorPlayerProfileId: 6, status: 2, isActive: true,
    rule: null, createdAt: nowIso(),
  },
  {
    id: 3, title: "دوئل کرج", description: "بازی جدی؛ فقط سطح متوسط به بالا.",
    visibility: 1, joinMode: 1, unfilledPolicy: 1, costSplitType: 1, totalCost: 300000,
    requiredPlayersCount: 2, minPlayers: 2, maxPlayers: 4,
    registrationDeadline: tehranHourIso(2, 10), paymentDeadline: tehranHourIso(2, 12),
    preferredStartAt: tehranHourIso(4, 16), preferredEndAt: tehranHourIso(4, 18),
    cityId: 2, clubId: 3, creatorPlayerProfileId: 4, status: 2, isActive: true,
    rule: { minAge: 18, maxAge: 45, requiredGender: 1, minSkillLevel: 2, maxSkillLevel: 5, description: "بازی رسمی با امتیازشماری." },
    createdAt: nowIso(),
  },
  {
    id: 4, title: "بازی پنج‌شنبه گذشته", description: "بازی تمام‌شده با نتیجه‌ی ثبت‌شده.",
    visibility: 1, joinMode: 1, unfilledPolicy: 2, costSplitType: 1, totalCost: 400000,
    requiredPlayersCount: 3, minPlayers: 2, maxPlayers: 4,
    registrationDeadline: tehranHourIso(-5, 12), paymentDeadline: tehranHourIso(-5, 14),
    preferredStartAt: tehranHourIso(-4, 18), preferredEndAt: tehranHourIso(-4, 20),
    cityId: 1, clubId: 1, creatorPlayerProfileId: 2, status: 7, isActive: true,
    rule: null, createdAt: nowIso(),
  },
];

// اعضای هر مچ؛ status: 2 = پذیرفته
const participants = [
  { id: 1, matchId: 1, playerProfileId: 3, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 112500 },
  { id: 2, matchId: 1, playerProfileId: 6, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 112500 },
  { id: 3, matchId: 2, playerProfileId: 6, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 0 },
  { id: 4, matchId: 3, playerProfileId: 4, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 0 },
  { id: 5, matchId: 3, playerProfileId: 5, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 0 },
  { id: 6, matchId: 3, playerProfileId: 2, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 0 },
  { id: 7, matchId: 4, playerProfileId: 2, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 100000 },
  { id: 8, matchId: 4, playerProfileId: 3, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 100000 },
  { id: 9, matchId: 4, playerProfileId: 4, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 100000 },
  { id: 10, matchId: 4, playerProfileId: 6, status: 2, joinedAt: nowIso(), shareAmount: null, paidAmount: 100000 },
];

// نتیجه‌ی بازی شماره ۴: تیم A برد
const matchResults = new Map();
matchResults.set(4, {
  matchId: 4, winnerTeam: 1, recordedAt: nowIso(), editableUntil: null,
  players: [
    { playerProfileId: 2, name: "علی رضایی", avatarUrl: avatarUrl("علی رضایی"), team: 1, isWinner: true },
    { playerProfileId: 4, name: "رضا کریمی", avatarUrl: avatarUrl("رضا کریمی"), team: 1, isWinner: true },
    { playerProfileId: 3, name: "سارا محمدی", avatarUrl: avatarUrl("سارا محمدی"), team: 2, isWinner: false },
    { playerProfileId: 6, name: "امیر حسینی", avatarUrl: avatarUrl("امیر حسینی"), team: 2, isWinner: false },
  ],
  sets: [{ teamA: 6, teamB: 4 }, { teamA: 7, teamB: 5 }],
});

// ---------------------------------------------------------------
// مربیان
// ---------------------------------------------------------------

const coaches = [
  { id: 1, userId: 20, name: "مهدی مربیان", avatarUrl: avatarUrl("مهدی مربیان"), specialization: "پدل مقدماتی تا متوسط", experienceYears: 8, hourlyRate: 800000, averageRating: 4.7, reviewCount: 34, totalStudents: 12, cityId: 1, isVerified: true, isActive: true, biography: "مربی رسمی فدراسیون تنیس؛ ۸ سال تجربه‌ی آموزش پدل در تهران و کرج." },
  { id: 2, userId: 6, name: "امیر حسینی", avatarUrl: avatarUrl("امیر حسینی"), specialization: "تاکتیک دونفره و پوزیشن", experienceYears: 5, hourlyRate: 700000, averageRating: 4.5, reviewCount: 21, totalStudents: 8, cityId: 3, isVerified: true, isActive: true, biography: "بازیکن لیگ اصفهان؛ تمرکز روی تاکتیک‌های دونفره." },
  { id: 3, userId: 5, name: "نگار احمدی", avatarUrl: avatarUrl("نگار احمدی"), specialization: "پدل بانوان", experienceYears: 6, hourlyRate: 600000, averageRating: 4.8, reviewCount: 17, totalStudents: 5, cityId: 5, isVerified: false, isActive: true, biography: "قهرمان مسابقات پدل بانوان خراسان؛ کلاس‌های ویژه‌ی بانوان." },
];

const coachSlots = [
  { id: 1, coachId: 1, startAt: tehranHourIso(1, 10), endAt: tehranHourIso(1, 11), status: 1 },
  { id: 2, coachId: 1, startAt: tehranHourIso(1, 17), endAt: tehranHourIso(1, 18), status: 1 },
  { id: 3, coachId: 1, startAt: tehranHourIso(2, 11), endAt: tehranHourIso(2, 12), status: 1 },
  { id: 4, coachId: 2, startAt: tehranHourIso(1, 16), endAt: tehranHourIso(1, 17), status: 1 },
  { id: 5, coachId: 3, startAt: tehranHourIso(3, 9), endAt: tehranHourIso(3, 10), status: 1 },
];

const coachStudents = [
  { coachId: 1, playerProfileId: 2, totalPracticeHours: 24, enrollmentDate: nowIso() },
  { coachId: 1, playerProfileId: 3, totalPracticeHours: 12, enrollmentDate: nowIso() },
];

const coachReviews = [
  { id: 1, coachId: 1, userId: 2, rating: 5, comment: "صبور و دقیق؛ تمرین‌ها خیلی کاربردی بود.", createdAt: nowIso() },
  { id: 2, coachId: 1, userId: 3, rating: 4, comment: "خوب بود ولی وقت‌بندی سخت می‌شود.", createdAt: nowIso() },
];

// ---------------------------------------------------------------
// تورنمنت‌ها
// ---------------------------------------------------------------

const tournaments = [
  {
    id: 1, clubId: 1, title: "جام پدل آفتاب", description: "نخستین جام پدل آفتاب با ۱۶ تیم؛ حذفی تک‌حذف.",
    bannerUrl: seedImage("Slides", solidWebp(0x14, 0x6b, 0x3d), "banner-t1"),
    format: 1, status: 2, startDate: tehranHourIso(10, 9), endDate: tehranHourIso(10, 20),
    registrationDeadline: tehranHourIso(5, 23), minTeams: 4, maxTeams: 16, entryFee: 500000,
    prizeDescription: "۱۰ میلیون تومان + جام قهرمانی", requiredGender: null, minSkillLevel: 2, maxSkillLevel: 5,
    cancelReason: null,
  },
  {
    id: 2, clubId: 2, title: "چالش پدل اصفهان", description: "۸ تیم؛ ثبت‌نام بسته شده و شروع نزدیک است.",
    bannerUrl: seedImage("Slides", solidWebp(0x2f, 0x8f, 0x5f), "banner-t2"),
    format: 1, status: 3, startDate: tehranHourIso(3, 9), endDate: tehranHourIso(3, 18),
    registrationDeadline: tehranHourIso(-1, 23), minTeams: 4, maxTeams: 8, entryFee: 400000,
    prizeDescription: "۵ میلیون تومان", requiredGender: null, minSkillLevel: null, maxSkillLevel: null,
    cancelReason: null,
  },
  {
    id: 3, clubId: 3, title: "لیگ الوند", description: "لیگ گروهی (همه با همه)؛ در حال برگزاری.",
    bannerUrl: seedImage("Slides", solidWebp(0x0d, 0x3b, 0x2e), "banner-t3"),
    format: 2, status: 4, startDate: tehranHourIso(-1, 9), endDate: tehranHourIso(6, 20),
    registrationDeadline: tehranHourIso(-3, 23), minTeams: 4, maxTeams: 8, entryFee: 300000,
    prizeDescription: "سهمیه‌ی لیگ کشوری", requiredGender: 1, minSkillLevel: 2, maxSkillLevel: 5,
    cancelReason: null,
  },
];

function userById(id) {
  return users.find((u) => u.id === id);
}

const tournamentTeams = [
  { id: 1, tournamentId: 1, name: "تیم آفتاب", status: 2, seed: 1, finalPlacement: null, player1Id: 2, player2Id: 3 },
  { id: 2, tournamentId: 1, name: "تیم سنتر", status: 2, seed: 2, finalPlacement: null, player1Id: 6, player2Id: 4 },
  { id: 3, tournamentId: 2, name: "اصفهان یک", status: 2, seed: 1, finalPlacement: null, player1Id: 6, player2Id: 2 },
  { id: 4, tournamentId: 2, name: "اصفهان دو", status: 2, seed: 2, finalPlacement: null, player1Id: 3, player2Id: 5 },
  { id: 5, tournamentId: 3, name: "الوند سرخ", status: 2, seed: 1, finalPlacement: null, player1Id: 2, player2Id: 3 },
  { id: 6, tournamentId: 3, name: "الوند آبی", status: 2, seed: 2, finalPlacement: null, player1Id: 4, player2Id: 6 },
  { id: 7, tournamentId: 3, name: "کرج یاران", status: 2, seed: 3, finalPlacement: null, player1Id: 5, player2Id: 20 },
  { id: 8, tournamentId: 3, name: "تیم مشهد", status: 2, seed: 4, finalPlacement: null, player1Id: 10, player2Id: 1 },
];

// بازی‌های تورنمنت «لیگ الوند» (حذفی نیست؛ لیگ): چند بازی انجام‌شده
const tournamentMatches = [
  { id: 1, tournamentId: 3, round: 1, position: 1, team1Id: 5, team2Id: 6, winnerTeamId: 5, team1Sets: 2, team2Sets: 1, sets: [{ team1: 6, team2: 4 }, { team1: 5, team2: 7 }, { team1: 7, team2: 5 }], status: 3, courtId: 7, scheduledStart: tehranHourIso(-1, 10), scheduledEnd: tehranHourIso(-1, 11) },
  { id: 2, tournamentId: 3, round: 1, position: 2, team1Id: 7, team2Id: 8, winnerTeamId: 7, team1Sets: 2, team2Sets: 0, sets: [{ team1: 6, team2: 3 }, { team1: 6, team2: 2 }], status: 3, courtId: 8, scheduledStart: tehranHourIso(-1, 12), scheduledEnd: tehranHourIso(-1, 13) },
  { id: 3, tournamentId: 3, round: 2, position: 1, team1Id: 5, team2Id: 7, winnerTeamId: 5, team1Sets: 2, team2Sets: 0, sets: [{ team1: 6, team2: 1 }, { team1: 6, team2: 4 }], status: 3, courtId: 7, scheduledStart: tehranHourIso(0, 10), scheduledEnd: tehranHourIso(0, 11) },
  { id: 4, tournamentId: 3, round: 2, position: 2, team1Id: 6, team2Id: 8, winnerTeamId: 8, team1Sets: 1, team2Sets: 2, sets: [{ team1: 4, team2: 6 }, { team1: 7, team2: 5 }, { team1: 3, team2: 6 }], status: 3, courtId: 8, scheduledStart: tehranHourIso(0, 12), scheduledEnd: tehranHourIso(0, 13) },
  { id: 5, tournamentId: 3, round: 3, position: 1, team1Id: 5, team2Id: 8, winnerTeamId: null, team1Sets: 0, team2Sets: 0, sets: [], status: 2, courtId: 7, scheduledStart: tehranHourIso(2, 10), scheduledEnd: tehranHourIso(2, 11) },
  { id: 6, tournamentId: 3, round: 3, position: 2, team1Id: 6, team2Id: 7, winnerTeamId: null, team1Sets: 0, team2Sets: 0, sets: [], status: 1, courtId: null, scheduledStart: null, scheduledEnd: null },
];

// ---------------------------------------------------------------
// فروشگاه باشگاه آفتاب (محصولات و سفارش‌ها)
// ---------------------------------------------------------------

const products = [
  { id: 1, clubId: 1, name: "راکت پدل حرفه‌ای CARBON PRO", description: "راکت کربنی ۳۶۵ گرمی مناسب بازیکنان پیشرفته.", imageUrl: seedImage("Products", solidWebp(0x37, 0x47, 0x1f), "p1"), category: 1, price: 8500000, stockQuantity: 4 },
  { id: 2, clubId: 1, name: "توپ پدل سه‌تایی", description: "توپ‌های مچ با دوام بالا؛ استاندارد مسابقه.", imageUrl: seedImage("Products", solidWebp(0x5d, 0x40, 0x37), "p2"), category: 2, price: 450000, stockQuantity: 30 },
  { id: 3, clubId: 1, name: "گریپ راکت (دو عدد)", description: "گریپ ضدتعریق با چسبندگی بالا.", imageUrl: seedImage("Products", colorFromString("grip"), "p3"), category: 4, price: 120000, stockQuantity: 50 },
  { id: 4, clubId: 1, name: "کلاه کپ پدل", description: "کلاه سبک با آرم باشگاه آفتاب.", imageUrl: seedImage("Products", colorFromString("cap"), "p4"), category: 3, price: 800000, stockQuantity: 15 },
  { id: 5, clubId: 1, name: "مچ‌بند ضدعرق", description: "مچ‌بند نخی قابل‌شست‌وشو.", imageUrl: seedImage("Products", colorFromString("band"), "p5"), category: 4, price: 250000, stockQuantity: 20 },
];

const orders = [];

// ---------------------------------------------------------------
// بازارچه (آگهی‌های خرید و فروش)
// ---------------------------------------------------------------

const listings = [
  {
    id: 1, type: 1, status: 3, title: "زمین پدل ۵۰۰ متری در شمیران", description: "زمین دوبلکس با سند تک‌برگ؛ مناسب ساخت دو زمین پدل سرپوشیده.",
    price: 12000000000, isNegotiable: true, cityId: 1, address: "تهران، شمیران، خیابان باقری",
    latitude: 35.79, longitude: 51.46, areaSquareMeters: 500, courtsCount: null, sharePercent: null,
    sellerUserId: 10, imageUrls: [seedImage("Listings", solidWebp(0x4e, 0x34, 0x2e), "l1")],
    publishedAt: nowIso(), expiresAt: null, createdAt: nowIso(),
  },
  {
    id: 2, type: 4, status: 3, title: "فروش ۳۰٪ سهم باشگاه پدل الوند", description: "به دلیل مهاجرت، سهم ۳۰ درصدی از باشگاه فعال با ۲ زمین فروش می‌رسد.",
    price: 4500000000, isNegotiable: true, cityId: 2, address: "کرج، عظیمیه",
    latitude: 35.83, longitude: 50.99, areaSquareMeters: null, courtsCount: 2, sharePercent: 30,
    sellerUserId: 10, imageUrls: [seedImage("Listings", solidWebp(0x3e, 0x4e, 0x2e), "l2")],
    publishedAt: nowIso(), expiresAt: null, createdAt: nowIso(),
  },
  {
    id: 3, type: 2, status: 3, title: "فروش کامل باشگاه پدل سنتر اصفهان", description: "مجموعه‌ای فعال با ۳ زمین و کافی‌شاپ؛ دلایل مالی فروش.",
    price: 20000000000, isNegotiable: false, cityId: 3, address: "اصفهان، ملک‌صنعت",
    latitude: 32.64, longitude: 51.66, areaSquareMeters: 1200, courtsCount: 3, sharePercent: null,
    sellerUserId: 10, imageUrls: [seedImage("Listings", colorFromString("b3"), "l3")],
    publishedAt: nowIso(), expiresAt: null, createdAt: nowIso(),
  },
  {
    id: 4, type: 3, status: 3, title: "زمین ۸۰۰ متری مناسب ساخت زمین پدل", description: "زمین زراعی با کاربری ورزشی؛ ۲۰ دقیقه تا حرم مطهر.",
    price: 8000000000, isNegotiable: true, cityId: 5, address: "مشهد، وکیل‌آباد",
    latitude: 36.31, longitude: 59.55, areaSquareMeters: 800, courtsCount: null, sharePercent: null,
    sellerUserId: 10, imageUrls: [seedImage("Listings", colorFromString("b4"), "l4")],
    publishedAt: nowIso(), expiresAt: null, createdAt: nowIso(),
  },
  {
    id: 5, type: 1, status: 2, title: "زمین پدل در پردیسان", description: "آگهی جدید در انتظار بررسی ادمین.",
    price: 6000000000, isNegotiable: true, cityId: 3, address: "اصفهان، پردیسان",
    latitude: null, longitude: null, areaSquareMeters: 400, courtsCount: null, sharePercent: null,
    sellerUserId: 2, imageUrls: [seedImage("Listings", colorFromString("b5"), "l5")],
    publishedAt: null, expiresAt: null, createdAt: nowIso(),
  },
];

// ---------------------------------------------------------------
// رزروها
// ---------------------------------------------------------------

const bookings = [
  {
    id: 1, courtId: 1, userId: 2, paymentMode: 1, status: 2,
    startTime: tehranHourIso(1, 19), endTime: tehranHourIso(1, 20),
    totalPrice: 540000, minimumRequiredPayment: 100000, paidByBooker: 540000,
    holdExpiresAt: nowIso(), confirmedAt: nowIso(), matchId: null, extras: [],
    createdAt: nowIso(), isActive: true,
  },
  {
    id: 2, courtId: 4, userId: 2, paymentMode: 1, status: 1,
    startTime: tehranHourIso(2, 17), endTime: tehranHourIso(2, 18),
    totalPrice: 350000, minimumRequiredPayment: 70000, paidByBooker: 0,
    holdExpiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(), confirmedAt: null, matchId: null,
    extras: [], createdAt: nowIso(), isActive: true,
  },
  {
    id: 3, courtId: 1, userId: 3, paymentMode: 1, status: 2,
    startTime: tehranHourIso(3, 20), endTime: tehranHourIso(3, 21),
    totalPrice: 540000, minimumRequiredPayment: 100000, paidByBooker: 540000,
    holdExpiresAt: nowIso(), confirmedAt: nowIso(), matchId: null, extras: [],
    createdAt: nowIso(), isActive: true,
  },
  {
    id: 4, courtId: 2, userId: 4, paymentMode: 1, status: 2,
    startTime: tehranHourIso(1, 16), endTime: tehranHourIso(1, 17),
    totalPrice: 380000, minimumRequiredPayment: 80000, paidByBooker: 380000,
    holdExpiresAt: nowIso(), confirmedAt: nowIso(), matchId: null, extras: [],
    createdAt: nowIso(), isActive: true,
  },
  {
    id: 5, courtId: 1, userId: 2, paymentMode: 1, status: 4,
    startTime: tehranHourIso(-4, 18), endTime: tehranHourIso(-4, 19),
    totalPrice: 450000, minimumRequiredPayment: 100000, paidByBooker: 450000,
    holdExpiresAt: nowIso(), confirmedAt: nowIso(), matchId: 4, extras: [],
    createdAt: nowIso(), isActive: true,
  },
];

// ---------------------------------------------------------------
// کیف پول: تراکنش‌ها، برداشت‌ها، شارژها و پرداخت‌ها
// ---------------------------------------------------------------

const ledger = [
  { id: 1, userId: 2, type: 1, direction: 1, amount: 5000000, balanceAfter: 5000000, description: "شارژ کیف پول از درگاه", createdAt: nowIso() },
  { id: 2, userId: 2, type: 2, direction: 2, amount: 450000, balanceAfter: 4550000, description: "پرداخت رزرو زمین شماره ۱ باشگاه پدل آفتاب", createdAt: nowIso() },
  { id: 3, userId: 2, type: 3, direction: 1, amount: 200000, balanceAfter: 4750000, description: "بازگشت وجه لغو رزرو", createdAt: nowIso() },
  { id: 4, userId: 2, type: 10, direction: 2, amount: 2250000, balanceAfter: 2500000, description: "پرداخت سفارش فروشگاه باشگاه", createdAt: nowIso() },
];

const withdrawals = [
  { id: 1, userId: 3, amount: 500000, iban: "IR820540102680020817909002", status: 1, rejectionReason: null, trackingCode: null, createdAt: nowIso(), paidAt: null },
];

const topups = [];

// پرداخت‌های درگاه ماک؛ authority بعد از درخواست درگاه ساخته می‌شود
const payments = [];

// ---------------------------------------------------------------
// دوستی‌ها
// ---------------------------------------------------------------

const friendships = [
  { id: 1, player1ProfileId: 2, player2ProfileId: 3, status: 2 },
  { id: 2, player1ProfileId: 2, player2ProfileId: 4, status: 2 },
];

const friendRequests = [
  { id: 1, fromProfileId: 5, toProfileId: 2, status: 1 }, // درخواست ورودی برای علی
];

// ---------------------------------------------------------------
// اعلان‌ها، بازخورد و لاگ‌ها
// ---------------------------------------------------------------

const NOTIFICATION_TYPES = { 1: "رزرو", 2: "پرداخت", 3: "مچ", 4: "تورنمنت", 5: "سیستمی" };

const notifications = [
  { id: 1, userId: 2, type: 1, title: "رزرو شما تأیید شد", body: "رزرو زمین شماره ۱ باشگاه پدل آفتاب برای فردا ساعت ۱۹ تأیید شد.", isRead: false, readAt: null, sentAt: nowIso(), createdAt: nowIso(), dataJson: null },
  { id: 2, userId: 2, type: 3, title: "دعوت به بازی «دوئل کرج»", body: "رضا کریمی شما را به بازی دوئل کرج دعوت کرد.", isRead: false, readAt: null, sentAt: nowIso(), createdAt: nowIso(), dataJson: null },
  { id: 3, userId: 2, type: 2, title: "بازگشت وجه", body: "مبلغ ۲۰۰٬۰۰۰ تومان بابت لغو رزرو به کیف پول شما برگشت.", isRead: false, readAt: null, sentAt: nowIso(), createdAt: nowIso(), dataJson: null },
  { id: 4, userId: 2, type: 4, title: "ثبت‌نام جام پدل آفتاب باز شد", body: "برای شرکت در نخستین جام پدل آفتاب تا پایان هفته ثبت‌نام کنید.", isRead: true, readAt: nowIso(), sentAt: nowIso(), createdAt: nowIso(), dataJson: null },
  { id: 5, userId: 2, type: 5, title: "خوش آمدید به فیکسه", body: "پروفایل خود را کامل کنید تا بازیکنان بهتر شما را پیدا کنند.", isRead: true, readAt: nowIso(), sentAt: nowIso(), createdAt: nowIso(), dataJson: null },
];

const notificationPrefs = new Map(); // userId -> prefs
notificationPrefs.set(2, { pushEnabled: true, emailEnabled: true, quietHoursStart: "23:00", quietHoursEnd: "07:30" });

const feedbacks = [
  { id: 1, userId: 2, type: 1, status: 1, subject: "پیشنهاد فیلتر قیمت", message: "در جستجوی باشگاه‌ها فیلتر بازه‌ی قیمت اضافه کنید.", adminResponse: null, createdAt: nowIso(), resolvedAt: null },
  { id: 2, userId: 3, type: 2, status: 1, subject: "خطای صفحه‌ی پرداخت", message: "بعد از پرداخت موفق، دکمه‌ی بازگشت دوباره پرداخت را شروع می‌کند.", adminResponse: null, createdAt: nowIso(), resolvedAt: null },
];

const auditLogs = [
  { id: 1, userId: 1, userName: "مدیر فیکسه", action: "booking.cancel", entityType: "CourtBooking", entityId: "9", oldValuesJson: null, newValuesJson: null, ipAddress: "127.0.0.1", createdAt: nowIso() },
  { id: 2, userId: 1, userName: "مدیر فیکسه", action: "coach.verify", entityType: "Coach", entityId: "1", oldValuesJson: null, newValuesJson: null, ipAddress: "127.0.0.1", createdAt: nowIso() },
  { id: 3, userId: 1, userName: "مدیر فیکسه", action: "club.status", entityType: "Club", entityId: "1", oldValuesJson: null, newValuesJson: null, ipAddress: "127.0.0.1", createdAt: nowIso() },
  { id: 4, userId: 1, userName: "مدیر فیکسه", action: "match.deactivate", entityType: "OpenMatch", entityId: "4", oldValuesJson: null, newValuesJson: null, ipAddress: "127.0.0.1", createdAt: nowIso() },
  { id: 5, userId: 1, userName: "مدیر فیکسه", action: "user.role.add", entityType: "User", entityId: "10", oldValuesJson: null, newValuesJson: null, ipAddress: "127.0.0.1", createdAt: nowIso() },
  { id: 6, userId: 1, userName: "مدیر فیکسه", action: "court.deactivate", entityType: "Court", entityId: "10", oldValuesJson: null, newValuesJson: null, ipAddress: "127.0.0.1", createdAt: nowIso() },
];

const externalSources = [
  { id: 1, key: "padel-ir", name: "پدل ایران (منبع بیرونی)", baseUrl: "https://api.padel-ir.example", isEnabled: true, syncState: 2, lastSyncStartedAt: nowIso(), lastSyncFinishedAt: nowIso(), lastSyncMessage: "۴ باشگاه و ۱۲ زمین هم‌گام شد.", clubsCount: 4, courtsCount: 12 },
  { id: 2, key: "tehran-courts", name: "بانک زمین‌های تهران", baseUrl: "https://api.tehran-courts.example", isEnabled: false, syncState: 0, lastSyncStartedAt: null, lastSyncFinishedAt: null, lastSyncMessage: null, clubsCount: 2, courtsCount: 6 },
];

// ---------------------------------------------------------------
// اسلایدهای صفحه‌ی اصلی و بخش هوش مصنوعی پنل ادمین
// ---------------------------------------------------------------

const slides = [
  { id: 1, title: "با فیکسه زمین پدل رزرو کن", subtitle: "بهترین باشگاه‌های پدل ایران با قیمت لحظه‌ای", imageUrl: seedImage("Slides", solidWebp(0x14, 0x6b, 0x3d), "slide-1"), linkUrl: "/clubs", buttonText: "جستجوی باشگاه", displayOrder: 0, isActive: true, startsAt: null, endsAt: null },
  { id: 2, title: "جام پدل آفتاب؛ ثبت‌نام باز است", subtitle: "۱۶ تیم، ۱۰ میلیون تومان جایزه", imageUrl: seedImage("Slides", solidWebp(0x2f, 0x8f, 0x5f), "slide-2"), linkUrl: "/tournaments", buttonText: "مشاهده‌ی تورنمنت", displayOrder: 1, isActive: true, startsAt: null, endsAt: null },
  { id: 3, title: "هم‌بازی پیدا کن، مچ بساز", subtitle: "بازی‌های باز این هفته در شهر شما", imageUrl: seedImage("Slides", solidWebp(0x1b, 0x5e, 0x20), "slide-3"), linkUrl: "/matches", buttonText: "بازی‌های باز", displayOrder: 2, isActive: true, startsAt: null, endsAt: null },
];

const aiScopes = [
  { scope: "read.dashboard", label: "دیدن داشبورد", kind: "read", description: "آمار کلی سایت" },
  { scope: "read.users", label: "دیدن کاربران", kind: "read", description: "فهرست کاربران (شامل شماره موبایل)" },
  { scope: "read.bookings", label: "دیدن رزروها", kind: "read", description: "فهرست و جزئیات رزروها" },
  { scope: "read.matches", label: "دیدن مچ‌ها", kind: "read", description: "فهرست و جزئیات مچ‌ها" },
  { scope: "read.coaches", label: "دیدن مربیان", kind: "read", description: "فهرست مربیان" },
  { scope: "read.clubs", label: "دیدن باشگاه‌ها", kind: "read", description: "فهرست باشگاه‌ها و زمین‌ها" },
  { scope: "read.slides", label: "دیدن اسلایدها", kind: "read", description: "اسلایدهای صفحه‌ی اصلی" },
  { scope: "read.audit", label: "دیدن گزارش اقدامات", kind: "read", description: "Audit Log" },
  { scope: "booking.cancel", label: "لغو رزرو", kind: "write", description: "لغو رزرو و بازپرداخت طبق قوانین" },
  { scope: "match.toggle", label: "فعال/غیرفعال‌کردن مچ", kind: "write", description: "پنهان‌کردن مچ از دید عموم" },
  { scope: "match.result.void", label: "ابطال نتیجه‌ی مچ", kind: "write", description: "ابطال یا بازگردانی نتیجه‌ی ثبت‌شده" },
  { scope: "coach.verify", label: "تأیید مربی", kind: "write", description: "تأیید یا لغو تأیید مربی" },
  { scope: "coach.toggle", label: "فعال/غیرفعال‌کردن مربی", kind: "write", description: "غیرفعال‌سازی پروفایل مربی" },
  { scope: "court.toggle", label: "فعال/غیرفعال‌کردن زمین", kind: "write", description: "غیرفعال‌سازی زمین (بدون رزرو آینده)" },
  { scope: "slide.toggle", label: "فعال/غیرفعال‌کردن اسلاید", kind: "write", description: "نمایش یا پنهان‌کردن اسلاید صفحه‌ی اصلی" },
];

const aiKeys = [
  { id: 1, name: "دستیار پنل ادمین", keyPrefix: "fxai_9a2", createdAt: nowIso(), expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(), lastUsedAt: nowIso(), isRevoked: false, scopes: [{ scope: "read.dashboard", mode: 1 }, { scope: "read.bookings", mode: 1 }] },
];

const aiApprovals = [
  { id: 1, keyId: 1, keyName: "دستیار پنل ادمین", action: "booking.cancel", actionLabel: "لغو رزرو", targetId: 2, reason: "درخواست مشتری برای جابه‌جایی زمان رزرو", status: 1, createdAt: nowIso(), expiresAt: new Date(Date.now() + 3600000).toISOString(), resultMessage: null },
];

// ---------------------------------------------------------------
// پروفایل اجاره‌دهنده (مالک باشگاه)
// ---------------------------------------------------------------

const rentalOwners = [
  { id: 1, userId: 10, businessName: "مجموعه‌ی ورزشی آفتاب", description: "مالک و مدیر باشگاه پدل آفتاب و پدل سنتر اصفهان.", contactNumber: "09121112233", isVerified: true, clubId: 1 },
];

// ---------------------------------------------------------------
// db خروجی
// ---------------------------------------------------------------

export const db = {
  provinces,
  cities,
  users,
  wallets,
  clubs,
  courts,
  extras,
  clubReviews,
  matches,
  participants,
  matchResults,
  coaches,
  coachSlots,
  coachStudents,
  coachReviews,
  tournaments,
  tournamentTeams,
  tournamentMatches,
  products,
  orders,
  listings,
  bookings,
  ledger,
  withdrawals,
  topups,
  payments,
  friendships,
  friendRequests,
  notifications,
  notificationPrefs,
  feedbacks,
  auditLogs,
  externalSources,
  slides,
  aiScopes,
  aiKeys,
  aiApprovals,
  rentalOwners,
  // شمارنده‌های شناسه برای رکوردهای جدید
  seq: {
    user: 100, club: 10, court: 20, booking: 10, match: 10, participant: 20,
    payment: 10, ledger: 10, topup: 10, withdrawal: 10, notification: 10,
    listing: 10, order: 10, product: 10, team: 20, tournament: 10, review: 10,
    extra: 10, slide: 10, aiKey: 10, aiApproval: 10, audit: 10, feedback: 10,
    slot: 10, friendReq: 10, invite: 10, rentalOwner: 10, profile: 100,
  },
  tickets: new Map(), // ticket -> { userId, expiresAt }
  tokens: new Map(), // token -> { userId, role, expiresAt }
};

export { NOTIFICATION_TYPES, userById };

export function nextId(kind) {
  const id = db.seq[kind];
  db.seq[kind] = id + 1;
  return id;
}
