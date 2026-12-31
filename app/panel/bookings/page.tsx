import Link from "next/link";
import { BookingManager } from "@/components/panel/booking-manager";

export default function PanelBookingsPage() {
  return (
    <div className="stack">
      <header className="page-header panel-page-heading-row">
        <div>
          <h1 className="h3">رزروهای ثبت‌شده</h1>
          <p className="muted">رزروهای قطعی و در انتظار پرداخت را بر اساس تاریخ و وضعیت پیگیری کنید.</p>
        </div>
        <Link className="btn btn-ghost" href="/panel/schedule">تنظیم ساعات کاری و سانس‌ها</Link>
      </header>
      <BookingManager />
    </div>
  );
}
