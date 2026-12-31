"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { PickerSheet } from "@/components/home/picker-sheet";
import { formatCount } from "@/lib/format";
import type { City, Sport } from "@/lib/types";
import { CalendarIcon, PinIcon } from "./icons";
import { splitSportTabs, sportIconKey, type SportIconKey } from "./sports";

type HeroSearchProps = {
  sports: Sport[];
  sportsLoading: boolean;
  sportsError: boolean;
  onRetrySports: () => void;
  cities: City[];
  citiesLoading: boolean;
  citiesError: boolean;
  onRetryCities: () => void;
  cityId: number | null;
  dateKey: string;
  todayKey: string;
  timeFilter: string;
  sportId: number | null;
  onCityChange: (cityId: number | null) => void;
  onDateChange: (dateKey: string) => void;
  onTimeChange: (time: string) => void;
  onSportChange: (sportId: number) => void;
  onSubmit: () => void;
};

function TimeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 7.5v5l3 1.8" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </svg>
  );
}

function PadelIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13.5 4.5c3.2-1.2 5.9-.3 6.3 2.2.4 2.4-1.7 4.3-4.9 4.7-1.5.2-2.4.9-3 2l-1.6 3.1c-.4.7-1.3.9-1.9.4l-3-2.3c-.6-.5-.6-1.4 0-1.9l2.7-2.2c1-.8 1.4-1.8 1.3-3.3-.1-2 1.2-3.6 4.1-2.7Z" />
      <path d="m8.2 15.6-3.7 4" />
    </svg>
  );
}

function TennisIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="15.5" cy="8.5" r="4.5" />
      <path d="M12.5 11.5 4 20" />
      <path d="M14.2 5.6a5.6 5.6 0 0 1 4.2 4.2" />
    </svg>
  );
}

function FootballIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.25" />
      <path d="m12 8.6 2.4 1.7-.9 2.8h-3l-.9-2.8Z" />
      <path d="M12 3.75v4.85M4.4 9.6l5 .7M19.6 9.6l-5 .7M6.6 19l2.4-3.4M17.4 19l-2.4-3.4" />
    </svg>
  );
}

function OtherSportIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 3.75c2.2 2.4 3.4 5.2 3.4 8.25s-1.2 5.85-3.4 8.25c-2.2-2.4-3.4-5.2-3.4-8.25S9.8 6.15 12 3.75Z" />
      <path d="M3.9 12h16.2" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

const SPORT_ICONS: Record<SportIconKey, () => React.ReactNode> = {
  padel: PadelIcon,
  tennis: TennisIcon,
  football: FootballIcon,
  other: OtherSportIcon,
};

const TIME_OPTIONS = Array.from({ length: 18 }, (_, index) => index + 6);

const TIME_GROUPS: Array<{ label: string; hours: number[] }> = [
  { label: "صبح", hours: TIME_OPTIONS.filter((hour) => hour < 12) },
  { label: "ظهر و عصر", hours: TIME_OPTIONS.filter((hour) => hour >= 12 && hour < 18) },
  { label: "شب", hours: TIME_OPTIONS.filter((hour) => hour >= 18) },
];

function toPersianDigits(value: string): string {
  const digits = "۰۱۲۳۴۵۶۷۸۹";
  return value.replace(/[0-9]/g, (digit) => digits[Number(digit)] ?? digit);
}

function hourValue(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

function formatHourOption(hour: number): string {
  return `${toPersianDigits(String(hour).padStart(2, "0"))}:۰۰`;
}

function normalizePersianText(value: string): string {
  return value.replace(/ي/g, "ی").replace(/ك/g, "ک").trim();
}

function formatTimeFilter(timeFilter: string): string {
  return timeFilter === "all" ? "همه ساعت‌ها" : toPersianDigits(timeFilter);
}

export function HeroSearch({
  sports,
  sportsLoading,
  sportsError,
  onRetrySports,
  cities,
  citiesLoading,
  citiesError,
  onRetryCities,
  cityId,
  dateKey,
  todayKey,
  timeFilter,
  sportId,
  onCityChange,
  onDateChange,
  onTimeChange,
  onSportChange,
  onSubmit,
}: HeroSearchProps) {
  const [activePicker, setActivePicker] = useState<"city" | "time" | null>(null);
  const [cityQuery, setCityQuery] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const cityTriggerRef = useRef<HTMLButtonElement>(null);
  const timeTriggerRef = useRef<HTMLButtonElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const { primary, overflow } = useMemo(() => splitSportTabs(sports), [sports]);
  const hasMore = overflow.length > 0;
  const visibleTabs = hasMore ? primary : sports;
  const tabCount = visibleTabs.length + (hasMore ? 1 : 0);
  const activeSport = useMemo(
    () => sports.find((item) => item.id === sportId) ?? sports[0] ?? null,
    [sportId, sports],
  );
  const overflowActive = activeSport ? overflow.some((item) => item.id === activeSport.id) : false;
  const dialogOptions = overflow.length > 0 ? overflow : sports;

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    document.body.classList.add("fx-sheet-open");
    return () => document.body.classList.remove("fx-sheet-open");
  }, [moreOpen]);

  useEffect(() => {
    if (!moreOpen) return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      document.documentElement.style.setProperty("--fx-vvh", `${Math.round(viewport.height)}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      document.documentElement.style.removeProperty("--fx-vvh");
    };
  }, [moreOpen]);

  useEffect(() => {
    if (!moreOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTarget = dialogRef.current?.querySelector<HTMLElement>("[role='option'][aria-selected='true'], [role='option']");
    focusTarget?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMore();
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>("button:not(:disabled), [href], input, [tabindex]:not([tabindex='-1'])"),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moreOpen]);

  function closeMore(restoreFocus = true) {
    setMoreOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => moreButtonRef.current?.focus());
    }
  }

  function selectSport(next: Sport) {
    onSportChange(next.id);
    onSubmit();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function togglePicker(which: "city" | "time") {
    setActivePicker((current) => {
      const next = current === which ? null : which;
      if (next === "city") setCityQuery("");
      return next;
    });
  }

  function closePicker(which: "city" | "time") {
    setActivePicker(null);
    window.requestAnimationFrame(() => {
      (which === "city" ? cityTriggerRef : timeTriggerRef).current?.focus();
    });
  }

  const filteredCities = useMemo(() => {
    const query = normalizePersianText(cityQuery);
    if (!query) return cities;
    return cities.filter((item) => normalizePersianText(item.name).includes(query));
  }, [cities, cityQuery]);

  function focusTab(index: number) {
    if (tabCount <= 0) return;
    const normalized = ((index % tabCount) + tabCount) % tabCount;
    tabRefs.current[normalized]?.focus();
  }

  function handleTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusTab(index - 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusTab(index + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusTab(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusTab(tabCount - 1);
    }
  }

  function renderTab(index: number) {
    if (hasMore && index === primary.length) {
      const Icon = overflowActive && activeSport ? SPORT_ICONS[sportIconKey(activeSport)] : GridIcon;
      return (
        <button
          key="more"
          ref={(element) => {
            tabRefs.current[index] = element;
            moreButtonRef.current = element;
          }}
          type="button"
          role="tab"
          id="sport-tab-more"
          aria-selected={overflowActive}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-controls="fx-sport-dialog"
          aria-label={overflowActive && activeSport ? `بیشتر — ${activeSport.name}` : "بیشتر"}
          className={`fx-sport-tab fx-sport-tab-more${overflowActive ? " is-active" : ""}`}
          onClick={() => {
            setMoreOpen(true);
            setActivePicker(null);
          }}
          onKeyDown={(event) => handleTabKeyDown(event, index)}
        >
          <span className="fx-sport-tab-icon"><Icon /></span>
          <span className="fx-sport-tab-label">
            بیشتر
            <span className="fx-sport-tab-caret" aria-hidden="true"><ChevronIcon /></span>
          </span>
        </button>
      );
    }
    const tab = visibleTabs[index];
    if (!tab) return null;
    const Icon = SPORT_ICONS[sportIconKey(tab)];
    const selected = activeSport?.id === tab.id;
    return (
      <button
        key={tab.id}
        ref={(element) => {
          tabRefs.current[index] = element;
        }}
        type="button"
        role="tab"
        id={`sport-tab-${tab.id}`}
        aria-selected={selected}
        aria-controls="fx-venues"
        className={`fx-sport-tab${selected ? " is-active" : ""}`}
        onClick={() => {
          if (!selected) selectSport(tab);
        }}
        onKeyDown={(event) => {
          handleTabKeyDown(event, index);
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (!selected) selectSport(tab);
          }
        }}
      >
        <span className="fx-sport-tab-icon"><Icon /></span>
        <span className="fx-sport-tab-label">{tab.name}</span>
        <span className="fx-sport-tab-count" aria-label={`${formatCount(tab.courtsCount)} زمین`}>
          {formatCount(tab.courtsCount)}
        </span>
      </button>
    );
  }

  const cityLabel = cityId === null ? "همه شهرها" : cities.find((item) => item.id === cityId)?.name ?? "انتخاب‌شده";
  const timeLabel = formatTimeFilter(timeFilter);

  return (
    <section className="fx-hero" aria-labelledby="fx-hero-title">
      <h1 id="fx-hero-title" className="fx-hero-title">کجا بازی می‌کنی؟</h1>
      <form className="fx-booking-card" onSubmit={handleSubmit} role="search" aria-label="جستجوی زمین ورزشی">
        {sportsLoading && sports.length === 0 ? (
          <div className="fx-sport-tabs fx-sport-tabs-skeleton" aria-hidden="true">
            {[0, 1, 2, 3].map((item) => (
              <span key={item} className="fx-sport-tab-skeleton" />
            ))}
          </div>
        ) : sportsError && sports.length === 0 ? (
          <div className="fx-inline-warning" role="alert">
            <span>دریافت رشته‌های ورزشی ناموفق بود.</span>
            <button type="button" className="fx-reset-link" onClick={onRetrySports}>تلاش مجدد</button>
          </div>
        ) : sports.length === 0 ? (
          <div className="fx-sport-tabs-empty" role="status">هنوز رشته ورزشی فعالی ثبت نشده است.</div>
        ) : (
          <div className="fx-sport-tabs" role="tablist" aria-label="رشته ورزشی">
            {Array.from({ length: tabCount }, (_, index) => renderTab(index))}
          </div>
        )}

        <div className="fx-pickers">
          <button
            type="button"
            ref={cityTriggerRef}
            className={`fx-picker-row fx-picker-row-btn${activePicker === "city" ? " is-active" : ""}`}
            aria-label="شهر"
            aria-haspopup="dialog"
            aria-expanded={activePicker === "city"}
            aria-controls={activePicker === "city" ? "fx-city-sheet" : undefined}
            onClick={() => togglePicker("city")}
          >
            <span className="fx-picker-icon"><PinIcon size={20} /></span>
            <span className="fx-picker-text">
              <span className="fx-picker-label">شهر</span>
              <span className="fx-picker-value">{cityLabel}</span>
            </span>
            <span className="fx-picker-caret"><ChevronIcon /></span>
          </button>

          <div className="fx-picker-row is-date">
            <JalaliDatePicker
              id="fx-hero-date"
              className="fx-date-field"
              variant="field"
              label="تاریخ"
              leadingIcon={<CalendarIcon size={20} />}
              value={dateKey}
              min={todayKey}
              disablePast
              onChange={onDateChange}
              placeholder="انتخاب تاریخ"
            />
          </div>

          <button
            type="button"
            ref={timeTriggerRef}
            className={`fx-picker-row fx-picker-row-btn${activePicker === "time" ? " is-active" : ""}`}
            aria-label="ساعت"
            aria-haspopup="dialog"
            aria-expanded={activePicker === "time"}
            aria-controls={activePicker === "time" ? "fx-time-sheet" : undefined}
            onClick={() => togglePicker("time")}
          >
            <span className="fx-picker-icon"><TimeIcon /></span>
            <span className="fx-picker-text">
              <span className="fx-picker-label">ساعت</span>
              <span className="fx-picker-value">{timeLabel}</span>
            </span>
            <span className="fx-picker-caret"><ChevronIcon /></span>
          </button>
        </div>

        <button type="submit" className="fx-search-cta">جستجو</button>
      </form>

      <PickerSheet
        id="fx-city-sheet"
        title="انتخاب شهر"
        open={activePicker === "city"}
        onClose={() => closePicker("city")}
        triggerRef={cityTriggerRef}
        isMobile={isMobile}
      >
        {cities.length > 6 ? (
          <div className="fx-city-search">
            <input
              type="text"
              value={cityQuery}
              placeholder="جستجوی شهر..."
              aria-label="جستجوی شهر"
              onChange={(event) => setCityQuery(event.target.value)}
            />
            {cityQuery ? (
              <button type="button" className="fx-city-search-clear" aria-label="پاک کردن جستجو" onClick={() => setCityQuery("")}>
                <CloseIcon />
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="fx-city-list">
          <button
            type="button"
            className={`fx-city-option${cityId === null ? " is-selected" : ""}`}
            aria-pressed={cityId === null}
            onClick={() => { onCityChange(null); closePicker("city"); }}
          >
            <span className="fx-city-option-label">همه شهرها</span>
            {cityId === null ? <span className="fx-city-option-check"><CheckIcon /></span> : null}
          </button>
          {citiesLoading ? (
            <p className="fx-city-note" role="status">در حال دریافت شهرها...</p>
          ) : citiesError ? (
            <div className="fx-city-note" role="alert">
              <span>دریافت لیست شهرها ناموفق بود.</span>
              <button type="button" className="fx-city-retry" onClick={onRetryCities}>تلاش مجدد</button>
            </div>
          ) : filteredCities.length === 0 ? (
            <p className="fx-city-note">شهری با این نام پیدا نشد.</p>
          ) : (
            filteredCities.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`fx-city-option${cityId === item.id ? " is-selected" : ""}`}
                aria-pressed={cityId === item.id}
                onClick={() => { onCityChange(item.id); closePicker("city"); }}
              >
                <span className="fx-city-option-label">{item.name}</span>
                {cityId === item.id ? <span className="fx-city-option-check"><CheckIcon /></span> : null}
              </button>
            ))
          )}
        </div>
      </PickerSheet>

      <PickerSheet
        id="fx-time-sheet"
        title="انتخاب ساعت"
        open={activePicker === "time"}
        onClose={() => closePicker("time")}
        triggerRef={timeTriggerRef}
        isMobile={isMobile}
      >
        <button
          type="button"
          className={`fx-time-all${timeFilter === "all" ? " is-selected" : ""}`}
          aria-pressed={timeFilter === "all"}
          onClick={() => { onTimeChange("all"); closePicker("time"); }}
        >
          <span>همه ساعت‌ها</span>
          {timeFilter === "all" ? <span className="fx-city-option-check"><CheckIcon /></span> : null}
        </button>
        {TIME_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="fx-time-group-label">{group.label}</p>
            <div className="fx-time-grid">
              {group.hours.map((hour) => {
                const value = hourValue(hour);
                return (
                  <button
                    key={hour}
                    type="button"
                    className="fx-time-cell"
                    aria-pressed={timeFilter === value}
                    onClick={() => { onTimeChange(value); closePicker("time"); }}
                  >
                    {formatHourOption(hour)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </PickerSheet>

      {moreOpen ? (
        <>
          <div className="fx-sport-scrim" aria-hidden="true" onClick={() => closeMore()} />
          <div
            ref={dialogRef}
            id="fx-sport-dialog"
            className={`fx-sport-dialog${isMobile ? " is-sheet" : " is-popover"}`}
            role="dialog"
            aria-modal={isMobile ? true : undefined}
            aria-labelledby="fx-sport-dialog-title"
          >
            <span className="fx-sport-sheet-handle" aria-hidden="true" />
            <div className="fx-sport-dialog-head">
              <h2 id="fx-sport-dialog-title" className="fx-sport-dialog-title">انتخاب رشته ورزشی</h2>
              <button
                type="button"
                className="fx-sport-dialog-close"
                aria-label="بستن"
                onClick={() => closeMore()}
              >
                <CloseIcon />
              </button>
            </div>
            <ul className="fx-sport-options" role="listbox" aria-label="رشته‌های ورزشی">
              {dialogOptions.map((item) => {
                const Icon = SPORT_ICONS[sportIconKey(item)];
                const selected = item.id === activeSport?.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`fx-sport-option${selected ? " is-selected" : ""}`}
                      onClick={() => {
                        selectSport(item);
                        closeMore();
                      }}
                    >
                      <span className="fx-sport-option-icon"><Icon /></span>
                      <span className="fx-sport-option-label">{item.name}</span>
                      <span className="fx-sport-option-count">{formatCount(item.courtsCount)} زمین</span>
                      {selected ? <span className="fx-sport-option-check"><CheckIcon /></span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      ) : null}
    </section>
  );
}
