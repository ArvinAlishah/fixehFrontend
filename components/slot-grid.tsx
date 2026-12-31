import { Notice } from "./notice";
import { formatPrice, formatTime, parseApiDateTime } from "@/lib/format";
import type { Slot } from "@/lib/types";

type SlotGridProps = {
  slots: Slot[] | undefined;
  isLoading: boolean;
  hasError: boolean;
  selectedStartTime: string | null;
  onSelect: (slot: Slot) => void;
};

export function SlotGrid({ slots, isLoading, hasError, selectedStartTime, onSelect }: SlotGridProps) {
  if (hasError) {
    return <Notice tone="error">دریافت ساعت‌های خالی انجام نشد. صفحه را دوباره بارگذاری کنید.</Notice>;
  }

  if (isLoading || !slots) {
    return (
      <p className="muted" role="status">
        در حال دریافت ساعت‌های خالی…
      </p>
    );
  }

  if (slots.length === 0) {
    return <Notice>برای این روز ساعتی تعریف نشده است.</Notice>;
  }

  return (
    <ul className="slot-grid" aria-label="ساعت‌های این روز">
      {slots.map((slot) => (
        <li key={slot.startTime}>
          <button
            type="button"
            className="slot"
            aria-pressed={slot.startTime === selectedStartTime}
            disabled={!slot.available}
            onClick={() => onSelect(slot)}
          >
            <span className="slot-time">{formatTime(parseApiDateTime(slot.startTime))}</span>
            <span className="slot-price">{slot.available ? formatPrice(slot.price) : "رزرو شده"}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
