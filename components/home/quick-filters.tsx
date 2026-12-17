"use client";

export type QuickFilterValue = "all" | "evening" | "discount" | "available";

export const QUICK_FILTERS: { value: QuickFilterValue; label: string }[] = [
  { value: "all", label: "همه" },
  { value: "evening", label: "بعد از کار (۱۸ به بعد)" },
  { value: "discount", label: "دارای تخفیف" },
  { value: "available", label: "فقط دارای سانس خالی" },
];

export function QuickFilters({
  value,
  onChange,
}: {
  value: QuickFilterValue;
  onChange: (value: QuickFilterValue) => void;
}) {
  return (
    <div className="fx-quick-filters" role="group" aria-label="فیلترهای سریع سانس‌ها">
      {QUICK_FILTERS.map((filter) => (
        <button
          key={filter.value}
          type="button"
          className="fx-filter-chip"
          aria-pressed={value === filter.value}
          onClick={() => onChange(filter.value)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}
