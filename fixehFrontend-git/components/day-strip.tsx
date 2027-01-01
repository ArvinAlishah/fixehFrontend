import { formatCount, formatDayTile } from "@/lib/format";

export type DayItem = {
  dateKey: string;
  freeSlots: number | null;
};

type DayStripProps = {
  days: DayItem[];
  selectedDate: string;
  onSelect: (dateKey: string) => void;
};

export function DayStrip({ days, selectedDate, onSelect }: DayStripProps) {
  return (
    <div className="day-strip" role="group" aria-label="انتخاب روز">
      {days.map((day) => {
        const tile = formatDayTile(day.dateKey);
        const isSelected = day.dateKey === selectedDate;
        const meta =
          day.freeSlots === null
            ? "—"
            : day.freeSlots === 0
              ? "تکمیل"
              : `${formatCount(day.freeSlots)} ساعت خالی`;

        return (
          <button
            key={day.dateKey}
            type="button"
            className="day-tile"
            aria-pressed={isSelected}
            onClick={() => onSelect(day.dateKey)}
          >
            <span className="day-weekday">{tile.weekday}</span>
            <span className="day-number">{tile.day}</span>
            <span className="day-month">{tile.month}</span>
            <span className="day-meta">{meta}</span>
          </button>
        );
      })}
    </div>
  );
}
