import type { Metadata } from "next";
import { PaymentResultActions } from "@/components/payment-result-actions";

export const metadata: Metadata = {
  title: "نتیجه پرداخت",
};

type PaymentResultPageProps = {
  searchParams: Promise<{ purpose?: string; id?: string; status?: string }>;
};

export default async function PaymentResultPage({ searchParams }: PaymentResultPageProps) {
  const { purpose, id, status } = await searchParams;
  const isSuccess = status === "success";
  const isPending = status === "pending";
  const targetId = id && /^\d+$/.test(id) ? id : null;

  // برای رزرو و مچ، id همان شناسه‌ی رزرو یا مچ است
  const destinations: Record<string, { href: string; label: string }> = {
    booking: targetId
      ? { href: `/bookings/${targetId}`, label: "مشاهده رزرو" }
      : { href: "/bookings", label: "رزروهای من" },
    match: targetId
      ? { href: `/matches/${targetId}`, label: "مشاهده مسابقه" }
      : { href: "/matches", label: "مسابقات" },
    topup: { href: "/wallet", label: "کیف پول" },
    order: { href: "/orders", label: "سفارش‌های من" },
  };
  const destination = destinations[purpose ?? ""] ?? { href: "/bookings", label: "رزروهای من" };

  const title = isSuccess
    ? "پرداخت با موفقیت انجام شد"
    : isPending
      ? "پرداخت در حال بررسی است"
      : "پرداخت انجام نشد";
  const description = isSuccess
    ? "تراکنش شما با موفقیت ثبت شد."
    : isPending
      ? "هنوز پاسخ درگاه دریافت نشده است. چند دقیقه بعد وضعیت را بررسی کنید و دوباره پرداخت نکنید."
      : "تراکنش تکمیل نشد. اگر مبلغی از حساب شما کسر شده و برنگشت، با پشتیبانی تماس بگیرید.";

  return (
    <div className="container narrow">
      <section className="result-card" aria-labelledby="payment-result-heading">
        <span
          className={`result-mark ${isSuccess ? "result-mark-success" : "result-mark-failed"}`}
          aria-hidden="true"
        >
          {isSuccess ? "✓" : "!"}
        </span>
        <h1 id="payment-result-heading" className="h2">
          {title}
        </h1>
        <p className="muted">{description}</p>
        <PaymentResultActions destinationHref={destination.href} destinationLabel={destination.label} />
      </section>
    </div>
  );
}
