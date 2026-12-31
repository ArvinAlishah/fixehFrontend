import Link from "next/link";
import { BookingStatusBadge } from "../status-badge";
import { formatDateTime, formatPrice, formatTime, parseApiDateTime } from "@/lib/format";
import type { Booking } from "@/lib/types";
import "./player.css";

export function PlayerBookingCard({ booking }: { booking: Booking }) {
  const startsAt = parseApiDateTime(booking.startTime);
  const endsAt = parseApiDateTime(booking.endTime);
  const remaining = Math.max(0, booking.totalPrice - booking.paidByBooker);

  return (
    <Link href={`/bookings/${booking.id}`} className="player-card">
      <div className="stack-sm">
        <strong className="player-card-title">
          {booking.clubName} · {booking.courtName}
        </strong>
        <span className="player-card-meta">
          {formatDateTime(startsAt)} تا {formatTime(endsAt)}
        </span>
        {remaining > 0 ? <span className="player-card-meta">مانده پرداخت: {formatPrice(remaining)}</span> : null}
      </div>
      <div className="player-card-side">
        <BookingStatusBadge status={booking.status} />
        <span className="player-card-price">{formatPrice(booking.totalPrice)}</span>
      </div>
    </Link>
  );
}
