export type Wallet = {
  balance: number;
  lockedBalance: number;
};

export type LedgerItem = {
  id: number;
  type: number;
  direction: number;
  amount: number;
  balanceAfter: number;
  description: string | null;
  createdAt: string;
};

export type Withdrawal = {
  id: number;
  amount: number;
  iban: string;
  status: number;
  rejectionReason: string | null;
  trackingCode: string | null;
  createdAt: string;
  paidAt: string | null;
};

export type TopUpResult = {
  topUpId: number;
  redirectUrl: string;
};

export const LEDGER_DIRECTION_CREDIT = 1;

export const LEDGER_TYPE_LABELS: Record<number, string> = {
  1: "شارژ کیف پول",
  2: "پرداخت رزرو",
  3: "بازگشت وجه",
  4: "برداشت",
  5: "کمیسیون",
  6: "جریمه",
  7: "تسویه",
  8: "تعدیل",
  9: "سهم مچ",
  10: "پرداخت سفارش",
  11: "ثبت‌نام تورنمنت",
};

export const WITHDRAWAL_STATUS_LABELS: Record<number, string> = {
  1: "در انتظار بررسی",
  2: "تأیید شده و در صف واریز",
  3: "رد شده",
  4: "واریز شده",
  5: "ناموفق",
};

export const WITHDRAWAL_STATUS_TONE: Record<number, "pending" | "paid" | "rejected"> = {
  1: "pending",
  2: "pending",
  3: "rejected",
  4: "paid",
  5: "rejected",
};

export const TOPUP_LIMITS = { min: 10_000, max: 50_000_000 };
export const WITHDRAW_LIMITS = { min: 50_000, max: 50_000_000 };

export function isAmountInRange(value: number, limits: { min: number; max: number }): boolean {
  return Number.isInteger(value) && value >= limits.min && value <= limits.max;
}

export function formatToman(value: number): string {
  return `${new Intl.NumberFormat("fa-IR").format(Math.round(value))} تومان`;
}

export function formatWalletDate(isoDate: string): string {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(isoDate));
}
