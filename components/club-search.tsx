"use client";

import { useState } from "react";
import useSWR from "swr";
import { CityPicker } from "./city-select";
import { ClubCard } from "./club-card";
import { Notice } from "./notice";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatCount } from "@/lib/format";
import { CLUB_SORT_OPTIONS } from "@/lib/labels";
import type { ClubListItem, Paged } from "@/lib/types";

const PAGE_SIZE = 12;

type SearchFilters = {
  query: string;
  provinceId: number | null;
  cityId: number | null;
  sort: string;
  page: number;
};

const INITIAL_FILTERS: SearchFilters = {
  query: "",
  provinceId: null,
  cityId: null,
  sort: "rating",
  page: 1,
};

export function ClubSearch({ matchId }: { matchId?: string }) {
  const [draftQuery, setDraftQuery] = useState("");
  const [filters, setFilters] = useState<SearchFilters>(INITIAL_FILTERS);

  // هر تغییر فیلتر به صفحه‌ی اول برمی‌گردد، مگر اینکه صفحه صریحاً در patch باشد.
  function updateFilters(patch: Partial<SearchFilters>) {
    setFilters((current) => ({ ...current, page: 1, ...patch }));
  }

  const params = new URLSearchParams({
    sort: filters.sort,
    page: String(filters.page),
    pageSize: String(PAGE_SIZE),
  });
  if (filters.query) params.set("q", filters.query);
  if (filters.cityId !== null) params.set("cityId", String(filters.cityId));

  const { data, error, isLoading, isValidating } = useSWR<Paged<ClubListItem>>(
    proxyPath(`clubs?${params.toString()}`),
    apiFetcher,
    { keepPreviousData: true },
  );

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="stack-xl">
      <form
        role="search"
        className="filter-bar"
        onSubmit={(event) => {
          event.preventDefault();
          updateFilters({ query: draftQuery.trim() });
        }}
      >
        <div className="field grow">
          <label htmlFor="club-search-input">نام باشگاه</label>
          <div className="input-group">
            <input
              id="club-search-input"
              type="search"
              value={draftQuery}
              placeholder="مثلاً پدل سنتر"
              onChange={(event) => setDraftQuery(event.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              جستجو
            </button>
          </div>
        </div>

        <details className="rf-filters">
          <summary className="btn btn-ghost">فیلترها</summary>
        <CityPicker
          idPrefix="club-filter"
          provinceId={filters.provinceId}
          cityId={filters.cityId}
          provinceEmptyLabel="همه استان‌ها"
          cityEmptyLabel="همه شهرها"
          onProvinceChange={(provinceId) => updateFilters({ provinceId, cityId: null })}
          onCityChange={(cityId) => updateFilters({ cityId })}
        />

        <div className="field">
          <label htmlFor="club-sort">مرتب‌سازی</label>
          <select
            id="club-sort"
            value={filters.sort}
            onChange={(event) => updateFilters({ sort: event.target.value })}
          >
            {CLUB_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        </details>
      </form>

      <div aria-live="polite" aria-busy={isValidating} className="stack-xl">
        {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}

        {isLoading ? (
          <>
            <p className="sr-only" role="status">
              در حال دریافت باشگاه‌ها
            </p>
            <div className="grid-cards" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="card skeleton-card" />
              ))}
            </div>
          </>
        ) : null}

        {data && data.items.length === 0 ? (
          <div className="empty-state">
            <h2 className="h4">باشگاهی با این مشخصات پیدا نشد</h2>
            <p className="muted">فیلترها را تغییر دهید یا عبارت جستجو را کوتاه‌تر کنید.</p>
          </div>
        ) : null}

        {data && data.items.length > 0 ? (
          <>
            <p className="muted small">{formatCount(data.total)} باشگاه پیدا شد</p>
            <ul className="grid-cards">
              {data.items.map((club) => (
                <li key={club.id}>
                  <ClubCard club={club} matchId={matchId} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>

      {data && totalPages > 1 ? (
        <nav className="pagination" aria-label="صفحه‌بندی باشگاه‌ها">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={filters.page <= 1}
            onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
          >
            صفحه قبل
          </button>
          <span className="muted small">
            صفحه {formatCount(filters.page)} از {formatCount(totalPages)}
          </span>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={filters.page >= totalPages}
            onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
          >
            صفحه بعد
          </button>
        </nav>
      ) : null}
    </div>
  );
}
