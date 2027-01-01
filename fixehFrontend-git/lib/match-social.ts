import type { MatchDetail } from "./matches";

// نوع‌ها و برچسب‌های بخش اجتماعی مچ: دعوت‌نامه، تقسیم هزینه و امتیازدهی
// (فایل lib/matches.ts فایل مشترک است و تغییر نمی‌کند؛ توسعه‌ها اینجاست)

// ---------- مچ با فیلدهای اضافی موردنیاز پنل‌ها ----------
// MatchDetailDto سرور علاوه بر فیلدهای MatchDetail فرانت، این‌ها را هم برمی‌گرداند
export type MatchSocialParticipant = {
  id: number;
  playerProfileId: number;
  name: string;
  avatarUrl: string | null;
  status: number;
  joinedAt: string;
};

export type MatchSocialDetail = Omit<MatchDetail, "participants"> & {
  visibility: number;
  joinMode: number;
  costSplitType: number;
  status: number;
  creatorPlayerProfileId: number;
  participants: MatchSocialParticipant[];
};

// MatchVisibility
export const MATCH_VISIBILITY_PRIVATE = 2;
// MatchCostSplitType: 1=مساوی 2=دلخواه 3=پرداخت سازنده
export const COST_SPLIT_CUSTOM = 2;
export const COST_SPLIT_LABELS: Record<number, string> = {
  1: "تقسیم مساوی",
  2: "تعیین سهم دلخواه",
  3: "پرداخت کل توسط سازنده",
};

// وضعیت شرکت‌کننده بعد از پیوستن با دعوت‌نامه
export const JOIN_STATUS_LABELS: Record<number, string> = {
  1: "در انتظار تأیید سازنده",
  2: "پذیرفته شدید",
  4: "در لیست انتظار قرار گرفتید",
};

// ---------- دعوت‌نامه ----------
export type InviteCreateResult = { inviteId: number; token: string };
export type InviteJoinResult = { matchId: number; status: number };
export type FriendOption = { playerProfileId: number; name: string; avatarUrl: string | null; skillLevel: number | null };

// پیام فارسی خطاهای پیوستن با دعوت‌نامه؛ پیام سرور هم فارسی است، این نقشه اولویت دارد
export const INVITE_JOIN_ERRORS: Record<string, string> = {
  INVITE_NOT_FOUND: "لینک دعوت معتبر نیست.",
  INVITE_INACTIVE: "این دعوت دیگر فعال نیست.",
  INVITE_EXPIRED: "این دعوت منقضی شده است.",
  INVITE_EXHAUSTED: "ظرفیت استفاده از این دعوت تمام شده است.",
  INVITE_NOT_FOR_YOU: "این دعوت برای شما نیست.",
  ALREADY_PARTICIPANT: "شما قبلاً در این بازی ثبت‌نام کرده‌اید.",
  NOT_ALLOWED: "امکان ورود دوباره به این بازی وجود ندارد.",
  BLOCKED: "امکان ورود به این بازی وجود ندارد.",
  MATCH_NOT_OPEN: "ثبت‌نام در این بازی باز نیست.",
  REGISTRATION_CLOSED: "مهلت ثبت‌نام تمام شده است.",
  MATCH_LOCKED: "برای این بازی دعوت جدید ممکن نیست.",
};

// ---------- تقسیم هزینه ----------
export type MatchShare = {
  participantId: number;
  playerProfileId: number;
  name: string;
  isCreator: boolean;
  shareAmount: number | null;
  paidAmount: number;
};

export const SHARES_ERRORS: Record<string, string> = {
  NOT_CUSTOM: "این مچ تقسیم دلخواه ندارد.",
  NO_SPLIT_PAYMENT: "ابتدا زمین باید با پرداخت تقسیمی رزرو شود.",
  INVALID_SHARES: "برای همه بازیکنان تأییدشده باید سهم تعیین شود.",
  CREATOR_SHARE_TOO_LOW: "سهم سازنده نمی‌تواند از حداقل پیش‌پرداخت رزرو کمتر شود.",
  SHARE_LOCKED: "سهم بازیکنی که پرداخت کرده قابل تغییر نیست.",
};

// ---------- پرداخت سهم ----------
export type MatchPayMethod = 1 | 2 | 3; // PaymentMethod: 1=کیف پول 2=درگاه 3=ترکیبی
export const PAY_METHOD_WALLET: MatchPayMethod = 1;
export const PAY_METHOD_GATEWAY: MatchPayMethod = 2;

export type MatchPayResult = {
  status: string;
  paidNow: number;
  remainingForGateway: number;
  redirectUrl: string | null;
  paymentId: number | null;
};

// ---------- امتیازدهی هم‌بازی ----------
export const RATING_TAGS: { value: number; label: string }[] = [
  { value: 1, label: "وقت‌شناس" },
  { value: 2, label: "منصف‌باز" },
  { value: 4, label: "سطح خوب" },
  { value: 8, label: "دوستانه" },
  { value: 16, label: "هم‌تیمی خوب" },
];

export type RatablePlayer = {
  playerProfileId: number;
  name: string;
  avatarUrl: string | null;
  myScore: number | null;
  myTags: number | null;
  myComment: string | null;
};

export type MatchRatingState = {
  canRate: boolean;
  reason: string | null;
  opensAt: string | null;
  closesAt: string | null;
  players: RatablePlayer[];
};

export type RatingSubmit = {
  ratedPlayerProfileId: number;
  score: number;
  tags: number;
  comment?: string;
};

export const RATING_ERRORS: Record<string, string> = {
  RATING_CLOSED: "امتیازدهی در این بازه ممکن نیست.",
  NOT_A_PARTICIPANT: "این بازیکن در این بازی نبوده است.",
  SELF_RATING: "به خودتان نمی‌توانید امتیاز بدهید.",
  INVALID_SCORE: "امتیاز باید بین ۱ تا ۵ باشد.",
};
