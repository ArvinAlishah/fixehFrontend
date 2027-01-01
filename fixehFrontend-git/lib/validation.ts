const MOBILE_PATTERN = /^09\d{9}$/;

export function validateMobile(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "شماره موبایل را وارد کنید.";
  if (!MOBILE_PATTERN.test(trimmed)) return "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.";
  return null;
}

export function validatePassword(value: string): string | null {
  return value ? null : "رمز عبور را وارد کنید.";
}

export function validateRequired(value: string, message: string): string | null {
  return value.trim() ? null : message;
}
