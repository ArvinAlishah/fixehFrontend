export const DEFAULT_ERROR_MESSAGE = "خطایی رخ داد. لطفاً دوباره تلاش کنید.";
export const PERMISSION_DENIED_MESSAGE = "شما به این بخش دسترسی ندارید.";
export const NETWORK_ERROR_MESSAGE = "ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.";

// پیام‌های فارسی پشتیبان بر اساس کد خطای بک‌اند ({ title, code }) وقتی title در دسترس نباشد
const CODE_MESSAGES: Record<string, string> = {
  USERNAME_TAKEN: "این نام کاربری قبلاً انتخاب شده است.",
  INVALID_SPORT: "ورزش انتخاب‌شده معتبر نیست.",
  INVALID_SPORT_ATTRIBUTE: "ویژگی انتخاب‌شده برای این ورزش معتبر نیست.",
  INVALID_SKILL_LEVEL: "سطح مهارت انتخاب‌شده معتبر نیست.",
  INVALID_SPORTS: "ورزش‌ها باید معتبر، غیرتکراری و حداکثر ۵۰ مورد باشند.",
  FORBIDDEN: "شما به انجام این کار دسترسی ندارید.",
  VALIDATION_ERROR: "اطلاعات واردشده معتبر نیست. فیلدها را بررسی کنید.",
  INVALID_QUIET_HOURS: "شروع و پایان ساعات سکوت را هر دو وارد کنید.",
  INVALID_DATE_RANGE: "تاریخ پایان باید بعد از تاریخ شروع باشد.",
  INVALID_IMAGE_URL: "آدرس عکس معتبر نیست.",
  INVALID_LINK_URL: "لینک باید مسیر داخلی (مثل /clubs) یا آدرس https باشد.",
  INVALID_FEEDBACK_TYPE: "نوع بازخورد را انتخاب کنید.",
  INVALID_TIME: "زمان واردشده معتبر نیست.",
  REASON_REQUIRED: "دلیل را بنویسید (حداقل ۳ حرف).",
  NOTIFICATION_NOT_FOUND: "این اعلان پیدا نشد.",
  SLIDE_NOT_FOUND: "این اسلاید پیدا نشد.",
  EXTRA_NOT_FOUND: "این خدمت پیدا نشد.",
  EXTRA_INACTIVE: "این خدمت غیرفعال است.",
  FEEDBACK_NOT_FOUND: "این بازخورد پیدا نشد.",
  COACH_NOT_FOUND: "این مربی پیدا نشد.",
  CLUB_NOT_FOUND: "این باشگاه پیدا نشد.",
  COURT_NOT_FOUND: "این زمین پیدا نشد.",
  BOOKING_NOT_FOUND: "این رزرو پیدا نشد.",
  MATCH_NOT_FOUND: "این مچ پیدا نشد.",
  SLOT_NOT_FOUND: "این ساعت پیدا نشد.",
  SLOT_OVERLAP: "این ساعت با ساعت دیگری تداخل دارد.",
  SLOT_RESERVED: "این ساعت قبلاً رزرو شده است.",
  SLOT_UNAVAILABLE: "این ساعت در دسترس نیست.",
  CANNOT_ENROLL_SELF: "نمی‌توانید خودتان را به‌عنوان دانش‌آموز ثبت کنید.",
  NOT_ENROLLED: "شما در فهرست دانش‌آموزان این مربی نیستید.",
  NOT_STUDENT: "این کاربر دانش‌آموز این مربی نیست.",
  ALREADY_VOIDED: "نتیجه‌ی این بازی قبلاً باطل شده است.",
  RESULT_NOT_FOUND: "نتیجه‌ای برای این بازی ثبت نشده است.",
  INVALID_STATE: "این اقدام در وضعیت فعلی ممکن نیست.",
  INVALID_STATE_TRANSITION: "این اقدام در وضعیت فعلی ممکن نیست.",
  INVALID_STATUS: "وضعیت انتخاب‌شده معتبر نیست.",
  DUPLICATE_NAME: "نام واردشده تکراری است.",
  INVALID_PROVINCE: "استان انتخاب‌شده معتبر نیست.",
  HAS_CITIES: "این استان شهر دارد و قابل حذف نیست؛ ابتدا شهرها را حذف یا جابه‌جا کنید.",
  HAS_CLUBS: "این مورد در باشگاه‌ها استفاده شده و قابل حذف نیست.",
  MIXED_SELLERS: "در هر سفارش فقط محصولات یک باشگاه (به‌همراه محصولات فیکسه) قابل پرداخت است.",
  ORDER_CONFLICT: "قیمت یا موجودی یکی از اقلام تغییر کرده است. سبد را بازخوانی و دوباره تلاش کنید.",
  CART_ITEM_NOT_FOUND: "این قلم در سبد خرید پیدا نشد.",
  REVIEW_NOT_FOUND: "این نظر پیدا نشد.",
  DUPLICATE_REVIEW: "شما قبلاً برای این مورد نظر ثبت کرده‌اید.",
  INVALID_RATING: "امتیاز باید بین ۱ تا ۵ باشد.",
  DELIVERY_ADDRESS_REQUIRED: "برای محصولات فیزیکی، نشانی تحویل را وارد کنید.",
  INVALID_ICON: "فایل آیکون معتبر نیست.",
  INVALID_FILE_TYPE: "نوع فایل مجاز نیست.",
  FILE_TOO_LARGE: "حجم فایل بیشتر از حد مجاز است.",
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: Record<string, string[]>;
  readonly traceId?: string;

  constructor(status: number, message: string, code?: string, details?: Record<string, string[]>, traceId?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.traceId = traceId;
  }
}

type ProblemBody = { title?: string; code?: string; traceId?: string; details?: Record<string, string[]> };

function statusFallback(status: number): string {
  if (status === 401) return "برای ادامه ابتدا وارد حساب خود شوید.";
  if (status === 403) return PERMISSION_DENIED_MESSAGE;
  if (status === 404) return "موردی پیدا نشد. ممکن است حذف شده باشد.";
  if (status === 429) return "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.";
  if (status >= 500) return "سرور در حال حاضر پاسخ نمی‌دهد. کمی بعد دوباره تلاش کنید.";
  return DEFAULT_ERROR_MESSAGE;
}

export async function readApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as ProblemBody | null;
  const code = body?.code;
  const message = body?.title && /[\u0600-\u06ff]/.test(body.title) ? body.title : (code ? CODE_MESSAGES[code] : undefined) || statusFallback(response.status);
  const details = body?.details && typeof body.details === "object" ? Object.fromEntries(Object.entries(body.details).filter(([, messages]) => Array.isArray(messages) && messages.every((message) => typeof message === "string"))) : undefined;
  return new ApiError(response.status, message, code, details, body?.traceId);
}

export function errorCode(error: unknown): string | undefined {
  return error instanceof ApiError ? error.code : undefined;
}

export function isPermissionError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 403 || error.code === "FORBIDDEN");
}

export function isUnauthorizedError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return NETWORK_ERROR_MESSAGE;
  return DEFAULT_ERROR_MESSAGE;
}
