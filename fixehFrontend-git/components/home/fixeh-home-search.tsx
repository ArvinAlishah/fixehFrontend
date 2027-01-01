"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { addDaysToKey } from "@/lib/format";
import {
  JALALI_WEEKDAYS_SHORT,
  dateKeyToJalali,
  dateKeyWeekday,
  formatJalaliDate,
  formatJalaliMonth,
  jalaliMonthLength,
  jalaliToDateKey,
  toPersianDigits,
} from "@/lib/jalali";
import { matchesPersianQuery, sortByPersianName } from "@/lib/persian-search";
import { normalizeTimeSlotGroups } from "@/lib/time-slots";
import { formatClock24 } from "./fixeh-home-data";
import type { HomeCityOption, HomeSportKey, HomeSportTab } from "./fixeh-home-types";
import { CalendarIcon, CheckIcon, ChevronDownIcon, ClockIcon, MapPinIcon, SearchIcon } from "./fixeh-home-icons";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { useIsMobile } from "@/lib/use-media-query";

export type HomeSearchDraft = {
  cityId: string;
  dateKey: string;
  time: string;
};

type PopoverKey = "city" | "date" | "time" | null;

type Props = {
  todayKey: string;
  activeSport: HomeSportKey;
  sportTabs: HomeSportTab[];
  onSportChange: (key: HomeSportKey) => void;
  cities: HomeCityOption[];
  draft: HomeSearchDraft;
  onDraftChange: (patch: Partial<HomeSearchDraft>) => void;
  onSearch: () => void;
  statusMessage: string;
};

function CalendarPopover({
  todayKey,
  selectedKey,
  onSelect,
  inSheet = false,
}: {
  todayKey: string;
  selectedKey: string;
  onSelect: (dateKey: string) => void;
  inSheet?: boolean;
}) {
  const initial = dateKeyToJalali(selectedKey) ?? dateKeyToJalali(todayKey) ?? { jy: 1405, jm: 10, jd: 9 };
  const todayJalali = dateKeyToJalali(todayKey) ?? initial;
  const [view, setView] = useState({ jy: initial.jy, jm: initial.jm });
  const monthLabel = formatJalaliMonth(view.jy, view.jm);
  const daysInMonth = jalaliMonthLength(view.jy, view.jm);
  const firstWeekday = dateKeyWeekday(jalaliToDateKey(view.jy, view.jm, 1));
  const cells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  const atTodayMonth = view.jy === todayJalali.jy && view.jm === todayJalali.jm;
  const tomorrowKey = addDaysToKey(todayKey, 1);

  const goPrevMonth = () => {
    if (atTodayMonth) return;
    setView((current) =>
      current.jm === 1 ? { jy: current.jy - 1, jm: 12 } : { jy: current.jy, jm: current.jm - 1 },
    );
  };

  const goNextMonth = () => {
    setView((current) =>
      current.jm === 12 ? { jy: current.jy + 1, jm: 1 } : { jy: current.jy, jm: current.jm + 1 },
    );
  };

  return (
    <div
      id="fxh-date-popover"
      className={inSheet ? "fxh-calendar" : "fxh-popover fxh-calendar"}
      role="dialog"
      aria-label="انتخاب تاریخ"
    >
      <div className="fxh-calendar-quick">
        <button
          type="button"
          className={`fxh-calendar-quick-btn ${selectedKey === todayKey ? "is-selected" : ""}`}
          aria-pressed={selectedKey === todayKey}
          onClick={() => onSelect(todayKey)}
        >
          امروز
        </button>
        <button
          type="button"
          className={`fxh-calendar-quick-btn ${selectedKey === tomorrowKey ? "is-selected" : ""}`}
          aria-pressed={selectedKey === tomorrowKey}
          onClick={() => onSelect(tomorrowKey)}
        >
          فردا
        </button>
      </div>

      <div className="fxh-calendar-head">
        <button
          type="button"
          className="fxh-calendar-nav"
          aria-label="ماه قبل"
          disabled={atTodayMonth}
          onClick={goPrevMonth}
        >
          ›
        </button>
        <span className="fxh-calendar-month" aria-live="polite">
          {monthLabel}
        </span>
        <button type="button" className="fxh-calendar-nav" aria-label="ماه بعد" onClick={goNextMonth}>
          ‹
        </button>
      </div>

      <div className="fxh-calendar-weekdays" aria-hidden="true">
        {JALALI_WEEKDAYS_SHORT.map((weekday, index) => (
          <span key={index}>{weekday}</span>
        ))}
      </div>

      <div className="fxh-calendar-grid" role="group" aria-label={monthLabel}>
        {cells.map((day, index) => {
          if (day === null) {
            return <span key={`empty-${index}`} className="fxh-calendar-empty" aria-hidden="true" />;
          }
          const dateKey = jalaliToDateKey(view.jy, view.jm, day);
          const disabled = dateKey < todayKey;
          const selected = dateKey === selectedKey;
          return (
            <button
              key={dateKey}
              type="button"
              className={`fxh-calendar-day ${selected ? "is-selected" : ""} ${dateKey === todayKey ? "is-today" : ""}`}
              disabled={disabled}
              aria-pressed={selected}
              aria-current={dateKey === todayKey ? "date" : undefined}
              aria-label={formatJalaliDate(dateKey, { withWeekday: true })}
              onClick={() => onSelect(dateKey)}
            >
              {toPersianDigits(day)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FixehHomeSearch({
  todayKey,
  activeSport,
  sportTabs,
  onSportChange,
  cities,
  draft,
  onDraftChange,
  onSearch,
  statusMessage,
}: Props) {
  const [open, setOpen] = useState<PopoverKey>(null);
  const [sportsSheetOpen, setSportsSheetOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const isMobile = useIsMobile();
  const filtersRef = useRef<HTMLDivElement>(null);
  const cityTriggerRef = useRef<HTMLButtonElement>(null);
  const dateTriggerRef = useRef<HTMLButtonElement>(null);
  const timeTriggerRef = useRef<HTMLButtonElement>(null);

  const { data: timeSlotGroupsRaw } = useSWR<unknown>(proxyPath("time-slots/groups"), apiFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const timeSlotGroups = useMemo(() => normalizeTimeSlotGroups(timeSlotGroupsRaw), [timeSlotGroupsRaw]);

  const sortedCities = useMemo(() => sortByPersianName(cities), [cities]);
  const filteredCities = useMemo(
    () => sortedCities.filter((city) => matchesPersianQuery(city.name, cityQuery)),
    [sortedCities, cityQuery],
  );

  const restoreFocus = useCallback((which: PopoverKey) => {
    if (which === "city") cityTriggerRef.current?.focus();
    else if (which === "date") dateTriggerRef.current?.focus();
    else if (which === "time") timeTriggerRef.current?.focus();
  }, []);

  const closePopover = useCallback(
    (which: PopoverKey = open, focus = false) => {
      setOpen(null);
      setCityQuery("");
      if (focus) restoreFocus(which);
    },
    [open, restoreFocus],
  );

  useEffect(() => {
    if (!open || isMobile) return;
    const handlePointer = (event: MouseEvent | TouchEvent) => {
      if (filtersRef.current && !filtersRef.current.contains(event.target as Node)) {
        setOpen(null);
        setCityQuery("");
      }
    };
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePopover(open, true);
      }
    };
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("touchstart", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("touchstart", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, isMobile, closePopover]);

  const togglePopover = (which: Exclude<PopoverKey, null>) => {
    if (open !== which && which === "city") setCityQuery("");
    if (which !== "city" && open === "city") setCityQuery("");
    setOpen((current) => (current === which ? null : which));
  };

  const selectCity = (cityId: string) => {
    onDraftChange({ cityId });
    closePopover("city", true);
  };

  const selectDate = (dateKey: string) => {
    onDraftChange({ dateKey });
    closePopover("date", true);
  };

  const selectTime = (time: string) => {
    onDraftChange({ time });
    closePopover("time", true);
  };

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]'));
    if (options.length === 0) return;
    event.preventDefault();
    const currentIndex = options.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex: number;
    if (event.key === "ArrowDown") {
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % options.length;
    } else {
      nextIndex = currentIndex < 0 ? options.length - 1 : (currentIndex - 1 + options.length) % options.length;
    }
    options[nextIndex]?.focus();
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentKey: HomeSportKey) => {
    const index = sportTabs.findIndex((tab) => tab.key === currentKey);
    if (index < 0) return;
    let nextIndex = index;
    if (event.key === "ArrowLeft") nextIndex = (index + 1) % sportTabs.length;
    else if (event.key === "ArrowRight") nextIndex = (index - 1 + sportTabs.length) % sportTabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = sportTabs.length - 1;
    else return;
    event.preventDefault();
    const nextTab = sportTabs[nextIndex];
    onSportChange(nextTab.key);
    document.getElementById(`fxh-tab-${nextTab.key}`)?.focus();
  };

  const cityLabel = draft.cityId === "all" ? "همه شهرها" : (cities.find((city) => city.id === draft.cityId)?.name ?? "همه شهرها");
  const dateLabel = formatJalaliDate(draft.dateKey, { withYear: true });
  const timeLabel = draft.time === "all" ? "همه ساعت‌ها" : formatClock24(draft.time);

  const handleSearch = () => {
    setOpen(null);
    setSportsSheetOpen(false);
    onSearch();
  };

  const visibleTabs = isMobile ? sportTabs.slice(0, 2) : sportTabs;
  const hasOverflowTabs = isMobile && sportTabs.length > visibleTabs.length;

  const cityPickerBody = (
    <div className="fxh-picker-body">
      <div className="fxh-picker-search">
        <SearchIcon size={16} />
        <input
          type="search"
          className="fxh-picker-search-input"
          placeholder="جستجوی شهر…"
          aria-label="جستجوی شهر"
          value={cityQuery}
          onChange={(event) => setCityQuery(event.target.value)}
          autoFocus={!isMobile}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div
        id="fxh-city-listbox"
        className="fxh-picker-options"
        role="listbox"
        aria-label="انتخاب شهر"
        onKeyDown={handleListKeyDown}
      >
        <button
          type="button"
          role="option"
          aria-selected={draft.cityId === "all"}
          className={`fxh-option fxh-option-pinned ${draft.cityId === "all" ? "is-selected" : ""}`}
          onClick={() => selectCity("all")}
        >
          <span>همه شهرها</span>
          {draft.cityId === "all" ? <CheckIcon size={16} /> : null}
        </button>
        {filteredCities.map((city) => {
          const selected = draft.cityId === city.id;
          return (
            <button
              key={city.id}
              type="button"
              role="option"
              aria-selected={selected}
              className={`fxh-option ${selected ? "is-selected" : ""}`}
              onClick={() => selectCity(city.id)}
            >
              <span>{city.name}</span>
              {selected ? <CheckIcon size={16} /> : null}
            </button>
          );
        })}
      </div>
      {filteredCities.length === 0 ? (
        <p className="fxh-picker-empty" role="status">
          شهری با این نام پیدا نشد.
        </p>
      ) : null}
    </div>
  );

  const timeOptionsList = (
    <>
      <button
        type="button"
        role="option"
        aria-selected={draft.time === "all"}
        className={`fxh-option fxh-option-pinned ${draft.time === "all" ? "is-selected" : ""}`}
        onClick={() => selectTime("all")}
      >
        <span>همه ساعت‌ها</span>
        {draft.time === "all" ? <CheckIcon size={16} /> : null}
      </button>
      {timeSlotGroups.map((group) => (
        <div key={group.id} className="fxh-time-group" role="group" aria-labelledby={`fxh-time-group-${group.id}`}>
          <div id={`fxh-time-group-${group.id}`} className="fxh-time-group-title">
            <span>{group.title}</span>
            <span className="fxh-time-group-range" aria-hidden="true">
              {group.slots[0]?.label}–{group.slots[group.slots.length - 1]?.label}
            </span>
          </div>
          <div className="fxh-time-grid">
            {group.slots.map((slot) => {
              const selected = draft.time === slot.time;
              return (
                <button
                  key={slot.time}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`fxh-time-slot ${selected ? "is-selected" : ""}`}
                  onClick={() => selectTime(slot.time)}
                >
                  <span>{slot.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );

  return (
    <section className="fxh-hero" aria-labelledby="fxh-hero-title">
      <div className="fxh-container">
        <h1 id="fxh-hero-title" className="fxh-hero-title">
          کجا بازی می‌کنی؟
        </h1>

        <div className="fxh-search-card">
          <div className="fxh-sport-tabs" role="tablist" aria-label="انتخاب ورزش">
            {visibleTabs.map((tab) => {
              const selected = activeSport === tab.key;
              return (
                <button
                  key={tab.key}
                  id={`fxh-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="fxh-results"
                  tabIndex={selected ? 0 : -1}
                  className={`fxh-sport-tab ${selected ? "is-active" : ""}`}
                  onClick={() => onSportChange(tab.key)}
                  onKeyDown={(event) => handleTabKeyDown(event, tab.key)}
                >
                  {tab.iconUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={tab.iconUrl} alt="" width={20} height={20} className="fxh-sport-tab-icon" loading="lazy" decoding="async" />
                  ) : null}
                  <span>{tab.label}</span>
                  <span className="fxh-tab-count">{toPersianDigits(tab.count)}</span>
                </button>
              );
            })}
            {hasOverflowTabs ? (
              <button
                type="button"
                className="fxh-sport-more"
                aria-haspopup="dialog"
                aria-expanded={sportsSheetOpen}
                onClick={() => setSportsSheetOpen(true)}
              >
                <span>بیشتر</span>
                <ChevronDownIcon size={14} />
              </button>
            ) : null}
          </div>

          {isMobile && sportsSheetOpen ? (
            <BottomSheet open onClose={() => setSportsSheetOpen(false)} title="ورزش‌ها">
              <div className="fxh-sport-sheet-list" role="listbox" aria-label="انتخاب ورزش">
                {sportTabs.map((tab) => {
                  const selected = activeSport === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`fxh-sport-sheet-option ${selected ? "is-selected" : ""}`}
                      onClick={() => {
                        onSportChange(tab.key);
                        setSportsSheetOpen(false);
                      }}
                    >
                      {tab.iconUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={tab.iconUrl} alt="" width={22} height={22} className="fxh-sport-tab-icon" loading="lazy" decoding="async" />
                      ) : null}
                      <span>{tab.label}</span>
                      <span className="fxh-tab-count">{toPersianDigits(tab.count)}</span>
                    </button>
                  );
                })}
              </div>
            </BottomSheet>
          ) : null}

          <div className="fxh-filters" ref={filtersRef}>
            <div className="fxh-filter-field">
              <button
                ref={cityTriggerRef}
                type="button"
                className="fxh-filter-trigger"
                aria-haspopup="dialog"
                aria-expanded={open === "city"}
                aria-controls="fxh-city-popover"
                onClick={() => togglePopover("city")}
              >
                <span className="fxh-filter-icon" aria-hidden="true">
                  <MapPinIcon size={18} />
                </span>
                <span className="fxh-filter-copy">
                  <span className="fxh-filter-label">شهر</span>
                  <span className="fxh-filter-value">{cityLabel}</span>
                </span>
                <ChevronDownIcon size={16} className={`fxh-filter-chevron ${open === "city" ? "is-open" : ""}`} />
              </button>
              {!isMobile && open === "city" ? (
                <div id="fxh-city-popover" className="fxh-popover fxh-picker-popover" role="dialog" aria-label="انتخاب شهر">
                  {cityPickerBody}
                </div>
              ) : null}
              {isMobile && open === "city" ? (
                <BottomSheet open onClose={() => closePopover("city", true)} title="انتخاب شهر">
                  <div id="fxh-city-popover" className="fxh-picker-sheet">
                    {cityPickerBody}
                  </div>
                </BottomSheet>
              ) : null}
            </div>

            <div className="fxh-filter-field">
              <button
                ref={dateTriggerRef}
                type="button"
                className="fxh-filter-trigger"
                aria-haspopup="dialog"
                aria-expanded={open === "date"}
                aria-controls="fxh-date-popover"
                onClick={() => togglePopover("date")}
              >
                <span className="fxh-filter-icon" aria-hidden="true">
                  <CalendarIcon size={18} />
                </span>
                <span className="fxh-filter-copy">
                  <span className="fxh-filter-label">تاریخ</span>
                  <span className="fxh-filter-value">{dateLabel}</span>
                </span>
                <ChevronDownIcon size={16} className={`fxh-filter-chevron ${open === "date" ? "is-open" : ""}`} />
              </button>
              {!isMobile && open === "date" ? (
                <CalendarPopover todayKey={todayKey} selectedKey={draft.dateKey} onSelect={selectDate} />
              ) : null}
              {isMobile && open === "date" ? (
                <BottomSheet open onClose={() => closePopover("date", true)} title="انتخاب تاریخ">
                  <CalendarPopover todayKey={todayKey} selectedKey={draft.dateKey} onSelect={selectDate} inSheet />
                </BottomSheet>
              ) : null}
            </div>

            <div className="fxh-filter-field">
              <button
                ref={timeTriggerRef}
                type="button"
                className="fxh-filter-trigger"
                aria-haspopup="listbox"
                aria-expanded={open === "time"}
                aria-controls="fxh-time-popover"
                onClick={() => togglePopover("time")}
              >
                <span className="fxh-filter-icon" aria-hidden="true">
                  <ClockIcon size={18} />
                </span>
                <span className="fxh-filter-copy">
                  <span className="fxh-filter-label">ساعت</span>
                  <span className="fxh-filter-value">{timeLabel}</span>
                </span>
                <ChevronDownIcon size={16} className={`fxh-filter-chevron ${open === "time" ? "is-open" : ""}`} />
              </button>
              {!isMobile && open === "time" ? (
                <div
                  id="fxh-time-popover"
                  className="fxh-popover fxh-picker-popover fxh-time-popover"
                  role="listbox"
                  aria-label="انتخاب ساعت"
                  onKeyDown={handleListKeyDown}
                >
                  {timeOptionsList}
                </div>
              ) : null}
              {isMobile && open === "time" ? (
                <BottomSheet open onClose={() => closePopover("time", true)} title="انتخاب ساعت">
                  <div
                    id="fxh-time-popover"
                    className="fxh-picker-sheet fxh-picker-options"
                    role="listbox"
                    aria-label="انتخاب ساعت"
                    onKeyDown={handleListKeyDown}
                  >
                    {timeOptionsList}
                  </div>
                </BottomSheet>
              ) : null}
            </div>
          </div>

          <button type="button" className="fxh-search-btn" onClick={handleSearch}>
            جستجو
          </button>
        </div>

        <p className="fxh-sr-only" role="status" aria-live="polite">
          {statusMessage}
        </p>
      </div>
    </section>
  );
}
