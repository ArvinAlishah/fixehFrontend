import { BOOKING_STATUS } from "@/lib/labels";

export function BookingStatusBadge({ status }: { status: number }) {
  const meta = BOOKING_STATUS[status] ?? { label: "نامشخص", tone: "neutral" as const };
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}
