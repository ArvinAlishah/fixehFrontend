"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { CalendarIcon, PinIcon, SearchIcon } from "./icons";

export type HeroSearchSuggestion = {
  id: string;
  kind: "club" | "court" | "city";
  title: string;
  detail: string;
  query: string;
  cityName?: string;
};

type HeroSearchProps = {
  cities: string[];
  city: string;
  dateKey: string;
  searchQuery: string;
  priceSort: "default" | "cheapest" | "expensive";
  clubCount: number;
  courtCount: number;
  suggestions: HeroSearchSuggestion[];
  onCityChange: (city: string) => void;
  onDateChange: (dateKey: string) => void;
  onSearchQueryChange: (query: string) => void;
  onPriceSortChange: (value: "default" | "cheapest" | "expensive") => void;
  onSuggestionSelect: (suggestion: HeroSearchSuggestion) => void;
  onSubmit: () => void;
};

export function HeroSearch({
  cities,
  city,
  dateKey,
  searchQuery,
  priceSort,
  clubCount,
  courtCount,
  suggestions,
  onCityChange,
  onDateChange,
  onSearchQueryChange,
  onPriceSortChange,
  onSuggestionSelect,
  onSubmit,
}: HeroSearchProps) {
  const [queryFocused, setQueryFocused] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const suggestionsOpen = queryFocused && searchQuery.trim().length >= 2;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQueryFocused(false);
    onSubmit();
  }

  function handleQueryKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!suggestionsOpen || suggestions.length === 0) {
      if (event.key === "Escape") setQueryFocused(false);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveSuggestionIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveSuggestionIndex((index) => (index - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      onSuggestionSelect(suggestions[activeSuggestionIndex] ?? suggestions[0]);
      setQueryFocused(false);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setQueryFocused(false);
    }
  }

  return (
    <section className="fx-hero" aria-labelledby="home-hero-title">
      <div className="fx-hero-content">
        <div className="fx-hero-copy">
          <h1 id="home-hero-title" className="fx-hero-title">
            زمین پدل بعدی‌ات را پیدا کن
          </h1>
          <p className="fx-hero-subtitle">
            باشگاه و زمان بازی را انتخاب کن؛ سانس‌های خالی را ببین و مستقیم برای رزرو اقدام کن.
          </p>
          <div className="fx-hero-facts" aria-label="اطلاعات فیکسه">
            {clubCount > 0 ? (
              <span><strong>{new Intl.NumberFormat("fa-IR").format(clubCount)}</strong> باشگاه</span>
            ) : null}
            {courtCount > 0 ? (
              <span><strong>{new Intl.NumberFormat("fa-IR").format(courtCount)}</strong> زمین قابل جست‌وجو</span>
            ) : null}
            <span>انتخاب سانس و رزرو آنلاین</span>
          </div>
        </div>

        <form className="fx-search-panel" onSubmit={handleSubmit} role="search" aria-label="جستجوی باشگاه و زمین پدل">
          <div className="fx-search-field fx-search-query-field">
            <label htmlFor="hero-search-query">باشگاه یا زمین</label>
            <div className="fx-search-control-wrap">
              <SearchIcon size={19} />
              <input
                id="hero-search-query"
                name="q"
                type="search"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen}
                aria-controls="fx-search-suggestions"
                aria-activedescendant={suggestionsOpen && suggestions.length > 0 ? `fx-search-option-${activeSuggestionIndex}` : undefined}
                value={searchQuery}
                onChange={(event) => {
                  onSearchQueryChange(event.target.value);
                  setActiveSuggestionIndex(0);
                }}
                onFocus={() => setQueryFocused(true)}
                onBlur={() => setQueryFocused(false)}
                onKeyDown={handleQueryKeyDown}
                placeholder="نام باشگاه یا زمین را بنویس…"
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            <div
              className="fx-search-suggestions"
              id="fx-search-suggestions"
              role="listbox"
              aria-label="پیشنهادهای جست‌وجو"
              hidden={!suggestionsOpen}
            >
                {suggestionsOpen && suggestions.length > 0 ? suggestions.map((suggestion, index) => (
                  <button
                    key={suggestion.id}
                    type="button"
                    id={`fx-search-option-${index}`}
                    role="option"
                    aria-selected={activeSuggestionIndex === index}
                    tabIndex={-1}
                    className="fx-search-suggestion"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onSuggestionSelect(suggestion);
                      setQueryFocused(false);
                    }}
                  >
                    <span className="fx-search-suggestion-icon" aria-hidden="true">
                      {suggestion.kind === "city" ? <PinIcon size={17} /> : <SearchIcon size={17} />}
                    </span>
                    <span className="fx-search-suggestion-copy">
                      <strong>{suggestion.title}</strong>
                      <small>{suggestion.detail}</small>
                    </span>
                    <span className="fx-search-suggestion-kind">
                      {suggestion.kind === "court" ? "زمین" : suggestion.kind === "city" ? "شهر" : "باشگاه"}
                    </span>
                  </button>
                )) : suggestionsOpen ? (
                  <div className="fx-search-suggestions-empty" role="status">
                    نتیجه‌ای پیدا نشد. نام باشگاه یا شهر دیگری را امتحان کن.
                  </div>
                ) : null}
            </div>
          </div>

          <div className="fx-search-field fx-search-city-field">
            <label htmlFor="hero-city">شهر</label>
            <div className="fx-search-control-wrap">
              <PinIcon size={19} />
              <select
                id="hero-city"
                name="city"
                value={city}
                onChange={(event) => onCityChange(event.target.value)}
              >
                <option value="all">همه شهرها</option>
                {cities.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
          </div>

          <div className="fx-search-field fx-search-date-field">
            <label htmlFor="hero-date">تاریخ بازی</label>
            <div className="fx-search-control-wrap">
              <CalendarIcon size={19} />
              <input
                id="hero-date"
                name="date"
                type="date"
                dir="ltr"
                value={dateKey}
                onChange={(event) => {
                  if (event.target.value) onDateChange(event.target.value);
                }}
              />
            </div>
          </div>

          <div className="fx-search-field fx-search-price-field">
            <label htmlFor="hero-price-sort">مرتب‌سازی قیمت</label>
            <div className="fx-search-control-wrap">
              <select
                id="hero-price-sort"
                name="priceSort"
                aria-label="مرتب‌سازی باشگاه‌ها بر اساس قیمت"
                value={priceSort}
                onChange={(event) => onPriceSortChange(event.currentTarget.value as typeof priceSort)}
              >
                <option value="default">پیش‌فرض</option>
                <option value="cheapest">ارزان‌ترین</option>
                <option value="expensive">گران‌ترین</option>
              </select>
            </div>
          </div>

          <button type="submit" className="fx-hero-submit">
            <SearchIcon size={19} />
            <span>جستجوی زمین</span>
          </button>
        </form>
      </div>
    </section>
  );
}
