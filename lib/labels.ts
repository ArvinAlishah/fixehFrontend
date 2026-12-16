export type StatusTone = "warning" | "success" | "info" | "neutral" | "danger";

// مقادیر enum سمت سرور به‌صورت عدد سریالایز می‌شوند (CourtBookingStatus).
export const BookingStatus = {
  PendingPayment: 1,
  Confirmed: 2,
  CheckedIn: 3,
  Completed: 4,
  CancelledByUser: 5,
  CancelledByClub: 6,
  CancelledByAdmin: 7,
  Expired: 8,
  NoShow: 9,
} as const;

export const BOOKING_STATUS: Record<number, { label: string; tone: StatusTone }> = {
  [BookingStatus.PendingPayment]: { label: "در انتظار پرداخت", tone: "warning" },
  [BookingStatus.Confirmed]: { label: "تأیید شده", tone: "success" },
  [BookingStatus.CheckedIn]: { label: "حضور ثبت شد", tone: "info" },
  [BookingStatus.Completed]: { label: "انجام شده", tone: "neutral" },
  [BookingStatus.CancelledByUser]: { label: "لغو توسط شما", tone: "danger" },
  [BookingStatus.CancelledByClub]: { label: "لغو توسط باشگاه", tone: "danger" },
  [BookingStatus.CancelledByAdmin]: { label: "لغو توسط مدیریت", tone: "danger" },
  [BookingStatus.Expired]: { label: "منقضی شده", tone: "neutral" },
  [BookingStatus.NoShow]: { label: "عدم حضور", tone: "danger" },
};

export const ClubStatus = {
  Draft: 1,
  PendingReview: 2,
  Approved: 3,
  Rejected: 4,
  Suspended: 5,
  Archived: 6,
} as const;

export const CLUB_STATUS: Record<number, { label: string; tone: StatusTone; hint: string }> = {
  [ClubStatus.Draft]: {
    label: "پیش‌نویس",
    tone: "neutral",
    hint: "اطلاعات باشگاه را کامل کنید و سپس برای بررسی ارسال کنید.",
  },
  [ClubStatus.PendingReview]: {
    label: "در انتظار بررسی",
    tone: "warning",
    hint: "باشگاه در صف بررسی مدیریت است و تا تأیید، در سایت نمایش داده نمی‌شود.",
  },
  [ClubStatus.Approved]: {
    label: "تأیید شده",
    tone: "success",
    hint: "باشگاه تأیید شده و برای کاربران نمایش داده می‌شود.",
  },
  [ClubStatus.Rejected]: {
    label: "رد شده",
    tone: "danger",
    hint: "باشگاه رد شده است. اطلاعات را اصلاح کنید و دوباره برای بررسی ارسال کنید.",
  },
  [ClubStatus.Suspended]: {
    label: "تعلیق شده",
    tone: "danger",
    hint: "فعالیت این باشگاه موقتاً متوقف شده است. برای پیگیری با پشتیبانی تماس بگیرید.",
  },
  [ClubStatus.Archived]: {
    label: "بایگانی شده",
    tone: "neutral",
    hint: "این باشگاه بایگانی شده است.",
  },
};

export const UPCOMING_BOOKING_STATUSES: number[] = [
  BookingStatus.PendingPayment,
  BookingStatus.Confirmed,
  BookingStatus.CheckedIn,
];

export const CANCELLABLE_BOOKING_STATUSES: number[] = [
  BookingStatus.PendingPayment,
  BookingStatus.Confirmed,
];

export const GENDER_OPTIONS = [
  { value: 1, label: "مرد" },
  { value: 2, label: "زن" },
] as const;

// نام فارسی نقش‌ها برای نمایش به کاربر (مقادیر سمت سرور: Player, Coach, ClubOwner, Staff, Admin, SuperAdmin)
export const ROLE_LABELS: Record<string, string> = {
  Player: "بازیکن",
  Coach: "مربی",
  ClubOwner: "مالک باشگاه",
  Staff: "کارمند باشگاه",
  Admin: "مدیر سایت",
  SuperAdmin: "مدیر ارشد",
};

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

export const CLUB_SORT_OPTIONS = [
  { value: "rating", label: "بیشترین امتیاز" },
  { value: "name", label: "نام باشگاه" },
  { value: "newest", label: "جدیدترین" },
] as const;
