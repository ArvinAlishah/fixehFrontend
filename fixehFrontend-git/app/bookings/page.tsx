import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookingList } from "@/components/booking-list";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "رزروهای من",
};

export default async function BookingsPage() {
  if (!(await isSignedIn())) redirect("/login?next=/bookings");

  return (
    <div className="container">
      <header className="page-header">
        <h1>رزروهای من</h1>
        <p className="muted">وضعیت رزروها، پرداخت و لغو را از همین صفحه مدیریت کنید.</p>
      </header>
      <BookingList />
    </div>
  );
}
