// نوع‌ها و برچسب‌های پنل تخصصی ادمین (قرارداد API: /api/admin/*)
export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };

export type AdminDashboard = {
  usersTotal: number; usersActive: number; usersActive30d: number;
  clubsApproved: number; clubsPending: number; clubsSuspended: number;
  bookingsToday: number; bookings30d: number; revenue30d: number;
  matchesOpen: number; matchesCompleted30d: number;
  coachesPending: number; listingsPending: number; withdrawalsPending: number;
};

export type AdminBookingRow = {
  id: number; clubName: string; courtName: string; startTime: string; bookerName: string; bookerMobile: string;
  totalPrice: number; status: number; paymentMode: number; createdAt: string;
};
export type AdminPayment = { id: number; amount: number; gateway: string | null; trackingCode: string | null; status: number; createdAt: string; paidAt: string | null };
export type AdminBookingDetail = {
  row: AdminBookingRow; minimumRequiredPayment: number; holdExpiresAt: string | null; confirmedAt: string | null;
  matchId: number | null; payments: AdminPayment[];
};

export type AdminMatchRow = {
  id: number; title: string | null; creatorName: string; status: number; isActive: boolean;
  acceptedCount: number; maxPlayers: number; hasResult: boolean; startAt: string | null; clubName: string | null;
};
export type AdminParticipant = { playerProfileId: number; name: string; status: number; shareAmount: number | null };
export type AdminMatchResult = {
  matchId: number; winnerTeam: number; recordedAt: string;
  players: { playerProfileId: number; name: string; team: number; isWinner: boolean }[];
  sets: { teamA: number; teamB: number }[];
};
export type AdminMatchDetail = { row: AdminMatchRow; participants: AdminParticipant[]; result: AdminMatchResult | null; resultVoided: boolean };

export type AdminCoachRow = {
  id: number; userId: number; name: string; mobile: string; specialization: string; experienceYears: number;
  hourlyRate: number; isVerified: boolean; isActive: boolean; totalStudents: number; averageRating: number;
};

export type AdminClubRow = { id: number; name: string; cityName: string; status: number; isActive: boolean; courtsCount: number; ownerName: string };
export type AdminCourtRow = {
  id: number; clubId: number; clubName: string; cityName: string; name: string;
  description: string | null; features: string[];
  sportId: number; sportName: string; isIndoor: boolean;
  hourlyRate: number; minimumBookingPayment: number; isActive: boolean; upcomingBookings: number;
};

export type AuditLog = {
  id: number; userId: number | null; userName: string | null; action: string; entityType: string; entityId: string | null;
  oldValuesJson: string | null; newValuesJson: string | null; ipAddress: string | null; createdAt: string;
};

export type AdminUserRow = { id: number; mobile: string; name: string; lastName: string; isActive: boolean; roles: string[] };
export type AdminUserOverview = {
  id: number; mobile: string; name: string; lastName: string; email: string | null; isActive: boolean; lastLoginAt: string | null;
  roles: string[]; bookings: number; isCoach: boolean;
  stats: { played: number; wins: number; losses: number; winRate: number; streak: number } | null;
};

export const BOOKING_STATUS: Record<number, { label: string; tone: string }> = {
  1: { label: "در انتظار پرداخت", tone: "badge-warning" },
  2: { label: "تأیید شده", tone: "badge-success" },
  3: { label: "حضور ثبت شد", tone: "badge-success" },
  4: { label: "انجام شده", tone: "badge-info" },
  5: { label: "لغو توسط کاربر", tone: "badge-danger" },
  6: { label: "لغو توسط باشگاه", tone: "badge-danger" },
  7: { label: "لغو توسط ادمین", tone: "badge-danger" },
  8: { label: "منقضی", tone: "badge-info" },
  9: { label: "عدم حضور", tone: "badge-danger" },
};

export const MATCH_STATUS: Record<number, { label: string; tone: string }> = {
  1: { label: "پیش‌نویس", tone: "badge-info" },
  2: { label: "در حال جذب بازیکن", tone: "badge-warning" },
  3: { label: "تکمیل ظرفیت", tone: "badge-info" },
  4: { label: "در انتظار پرداخت", tone: "badge-warning" },
  5: { label: "تأیید شده", tone: "badge-success" },
  6: { label: "در حال برگزاری", tone: "badge-success" },
  7: { label: "پایان‌یافته", tone: "badge-info" },
  8: { label: "لغو شده", tone: "badge-danger" },
  9: { label: "منقضی", tone: "badge-info" },
};

export const PARTICIPANT_STATUS: Record<number, string> = {
  1: "در انتظار", 2: "پذیرفته", 3: "ردشده", 4: "لیست انتظار", 5: "انصراف", 6: "حذف‌شده", 7: "عدم حضور",
};

export const CLUB_STATUS: Record<number, { label: string; tone: string }> = {
  1: { label: "پیش‌نویس", tone: "badge-info" },
  2: { label: "در انتظار بررسی", tone: "badge-warning" },
  3: { label: "تأیید شده", tone: "badge-success" },
  4: { label: "ردشده", tone: "badge-danger" },
  5: { label: "تعلیق", tone: "badge-danger" },
  6: { label: "بایگانی", tone: "badge-info" },
};

export const PAYMENT_STATUS: Record<number, string> = { 1: "در انتظار", 2: "موفق", 3: "ناموفق", 4: "بازگشت داده شد" };
export const PAYMENT_MODE: Record<number, string> = { 1: "پرداخت کامل", 2: "اشتراکی" };

export const AUDIT_ACTIONS: Record<string, string> = {
  "booking.cancel": "لغو رزرو",
  "match.activate": "فعال‌سازی مچ",
  "match.deactivate": "غیرفعال‌سازی مچ",
  "match.result.void": "ابطال نتیجه‌ی مچ",
  "match.result.restore": "بازگردانی نتیجه‌ی مچ",
  "coach.verify": "تأیید مربی",
  "coach.unverify": "لغو تأیید مربی",
  "coach.activate": "فعال‌سازی مربی",
  "coach.deactivate": "غیرفعال‌سازی مربی",
  "court.activate": "فعال‌سازی زمین",
  "court.deactivate": "غیرفعال‌سازی زمین",
  "user.activate": "فعال‌سازی کاربر",
  "user.deactivate": "غیرفعال‌سازی کاربر",
  "user.role.add": "افزودن نقش",
  "user.role.remove": "حذف نقش",
  "club.status": "تغییر وضعیت باشگاه",
};

// قرارداد داشبورد جامع مدیریت: GET /api/admin/dashboard/overview?days=7|30|90
export type AdminPendingAction = {
  key: string;
  title: string;
  description: string;
  count: number;
  priority: "high" | "normal" | string;
  href: string;
  oldestAt: string | null;
};

export type AdminTrendPoint = {
  date: string;
  newUsers: number;
  bookings: number;
  bookingRevenue: number;
};

export type AdminRecentActivity = {
  id: string;
  kind: "user" | "booking" | "club" | "withdrawal" | "admin" | string;
  title: string;
  subtitle: string;
  status: "success" | "danger" | "warning" | "info" | string;
  statusLabel: string;
  occurredAt: string;
  href: string;
};

export type AdminDashboardOverview = {
  lastUpdatedAt: string;
  periodDays: number;
  pendingActions: AdminPendingAction[];
  users: { total: number; active: number; newInPeriod: number };
  clubs: { total: number; approved: number; pending: number; suspended: number };
  bookings: { today: number; inPeriod: number; cancelledInPeriod: number };
  finance: {
    bookingRevenue: number;
    ordersCount: number;
    ordersRevenue: number;
    withdrawalRequestsInPeriod: number;
    pendingWithdrawalsCount: number;
    pendingWithdrawalsAmount: number;
    failedWithdrawalsCount: number;
  };
  matches: { active: number; completed: number };
  tournaments: { active: number; completed: number };
  trends: AdminTrendPoint[];
  recentActivities: AdminRecentActivity[];
};
