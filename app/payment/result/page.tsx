import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "نتیجه پرداخت",
};

type PaymentResultPageProps = {
  searchParams: Promise<{ purpose?: string; id?: string; status?: string }>;
};

export default async function PaymentResultPage({ searchParams }: PaymentResultPageProps) {
  const { purpose, id, status } = await searchParams;
  const isSuccess = status === "success";
  const isBooking = purpose === "booking";
  const bookingId = id && /^\d+$/.test(id) ? id : null;

  const destination = isBooking && bookingId ? `/bookings/${bookingId}` : "/bookings";
  const title = isSuccess ? "پرداخت با موفقیت انجام شد" : "پرداخت انجام نشد";
  const description = isSuccess
    ? isBooking
      ? "رزرو شما ثبت شد. جزئیات آن را در صفحه رزروهای خود ببینید."
      : "تراکنش شما با موفقیت ثبت شد."
    : "مبلغی از حساب شما کسر نشده است. می‌توانید دوباره تلاش کنید.";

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
        <div className="row">
          <Link className="btn btn-primary" href={destination}>
            {isBooking && bookingId ? "مشاهده رزرو" : "رزروهای من"}
          </Link>
          <Link className="btn btn-ghost" href="/clubs">
            ادامه جستجو
          </Link>
        </div>
      </section>
    </div>
  );
}
