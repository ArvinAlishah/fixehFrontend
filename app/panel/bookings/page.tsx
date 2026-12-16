import { BookingManager } from "@/components/panel/booking-manager";

export default function PanelBookingsPage() {
  return (
    <div className="stack">
      <header className="page-header">
        <h1 className="h3">رزروهای باشگاه</h1>
        <p className="muted">رزروهای زمین‌ها را بر اساس بازه زمانی و وضعیت فیلتر کنید.</p>
      </header>
      <BookingManager />
    </div>
  );
}
