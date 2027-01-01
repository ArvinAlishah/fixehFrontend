import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookingDetail } from "@/components/booking-detail";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "جزئیات رزرو",
};

type BookingPageProps = { params: Promise<{ id: string }> };

export default async function BookingPage({ params }: BookingPageProps) {
  const { id } = await params;
  const bookingId = Number(id);
  if (!Number.isInteger(bookingId) || bookingId <= 0) notFound();
  if (!(await isSignedIn())) redirect(`/login?next=${encodeURIComponent(`/bookings/${id}`)}`);

  return (
    <div className="container stack-xl">
      <nav aria-label="مسیر صفحه" className="small muted">
        <Link href="/bookings">رزروهای من</Link>
        <span aria-hidden="true"> / </span>
        <span>جزئیات رزرو</span>
      </nav>
      <BookingDetail bookingId={bookingId} />
    </div>
  );
}
