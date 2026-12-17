"use client";

import type { FormEvent } from "react";
import { CalendarIcon, PinIcon, SearchIcon } from "./icons";

type HeroSearchProps = {
  cities: string[];
  city: string;
  dateKey: string;
  onCityChange: (city: string) => void;
  onDateChange: (dateKey: string) => void;
  onSubmit: () => void;
};

export function HeroSearch({ cities, city, dateKey, onCityChange, onDateChange, onSubmit }: HeroSearchProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <section className="fx-hero" aria-labelledby="home-hero-title">
      <div className="fx-hero-inner">
        <h1 id="home-hero-title" className="fx-hero-title">
          قوانین بازی را ما فیکس می‌کنیم
        </h1>
        <form className="fx-hero-form" onSubmit={handleSubmit} role="search" aria-label="جستجوی زمین پدل">
          <div className="fx-field fx-field-city">
            <label className="sr-only" htmlFor="hero-city">
              شهر / منطقه
            </label>
            <span className="fx-field-icon" aria-hidden="true">
              <PinIcon size={19} />
            </span>
            <select
              id="hero-city"
              className="fx-field-control fx-field-control-select"
              value={city}
              onChange={(event) => onCityChange(event.target.value)}
            >
              <option value="all">همه شهرها</option>
              {cities.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="fx-field fx-field-date">
            <label className="sr-only" htmlFor="hero-date">
              تاریخ بازی
            </label>
            <span className="fx-field-icon" aria-hidden="true">
              <CalendarIcon size={19} />
            </span>
            <input
              id="hero-date"
              type="date"
              className="fx-field-control"
              value={dateKey}
              onChange={(event) => {
                if (event.target.value) onDateChange(event.target.value);
              }}
            />
          </div>

          <button type="submit" className="fx-hero-submit">
            <SearchIcon size={19} />
            <span>مشاهده زمین‌ها</span>
          </button>
        </form>
      </div>
    </section>
  );
}
