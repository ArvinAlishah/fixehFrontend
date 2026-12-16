import Link from "next/link";
import { BookingStatusBadge } from "../status-badge";
import { formatDateTime, formatTime, parseApiDateTime } from "@/lib/format";
import type { Booking } from "@/lib/types";
import "./player.css";

export function PlayerNextSession({ booking }: { booking: Booking | null }) {
  if (!booking) {
    return (
      <section className="empty-state" aria-label="سانس پیش رو">
        <h2 className="h4">سانس پیش‌رویی ندارید</h2>
        <p className="muted">
          <Link href="/clubs">باشگاه‌ها را ببینید</Link> و زمین مورد نظرتان را رزرو کنید.
        </p>
      </section>
    );
  }

  const startsAt = parseApiDateTime(booking.startTime);
  const endsAt = parseApiDateTime(booking.endTime);

  return (
    <section className="player-next" aria-label="سانس پیش رو">
      <div className="player-next-head">
        <span className="player-live-pill">
          <span className="player-live-dot" aria-hidden="true" />
          سانس پیش‌رو
        </span>
        <BookingStatusBadge status={booking.status} />
      </div>

      <h2 className="player-next-title">
        {booking.clubName} — {booking.courtName}
      </h2>

      <div className="player-next-meta">
        <span>{formatDateTime(startsAt)}</span>
        <span>
          ساعت {formatTime(startsAt)} تا {formatTime(endsAt)}
        </span>
        <span>رزروکننده: {booking.bookerName}</span>
      </div>

      <div className="row">
        <Link href={`/bookings/${booking.id}`} className="btn btn-primary">
          جزئیات و پرداخت
        </Link>
        <Link href={`/courts/${booking.courtId}`} className="btn btn-ghost">
          صفحه زمین
        </Link>
      </div>
    </section>
  );
}
