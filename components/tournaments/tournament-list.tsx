"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { CityPicker } from "@/components/city-select";
import { Notice } from "@/components/notice";
import { TournamentStatusBadge } from "@/components/tournaments/tournament-badges";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatDateTime, formatPrice, parseApiDateTime, resolveMediaUrl } from "@/lib/format";
import {
  TournamentStatus,
  TOURNAMENT_FORMAT,
  tournamentListQuery,
  type TournamentCard,
  type TournamentPaged,
} from "@/lib/tournaments";
import type { ClubListItem } from "@/lib/types";
import "@/components/tournaments/tournaments.css";

const PAGE_SIZE = 12;

// در جستجوی عمومی فقط وضعیت‌های عمومی معنا دارند؛ پیش‌نویس و لغوشده از سمت سرور برمی‌گردانده نمی‌شوند
const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "همه وضعیت‌ها" },
  { value: String(TournamentStatus.RegistrationOpen), label: "ثبت‌نام باز" },
  { value: String(TournamentStatus.RegistrationClosed), label: "ثبت‌نام بسته" },
  { value: String(TournamentStatus.InProgress), label: "در حال برگزاری" },
  { value: String(TournamentStatus.Completed), label: "پایان‌یافته" },
];

function TournamentCardItem({ tournament }: { tournament: TournamentCard }) {
  const bannerUrl = resolveMediaUrl(tournament.bannerUrl);
  const teamsPercent = Math.min(100, Math.round((tournament.teamsCount / Math.max(1, tournament.maxTeams)) * 100));

  return (
    <article className="card entity-card">
      <Link href={`/tournaments/${tournament.id}`} className="entity-media" aria-label={`مشاهده ${tournament.title}`} tabIndex={-1}>
        {bannerUrl ? (
          <img src={bannerUrl} alt="" loading="lazy" />
        ) : (
          <span className="media-placeholder" aria-hidden="true">{tournament.title.charAt(0)}</span>
        )}
      </Link>
      <div className="entity-body">
        <p className="meta-row">
          <span className="muted">{tournament.cityName} · {tournament.clubName}</span>
          <TournamentStatusBadge status={tournament.status} />
        </p>
        <h3 className="h4">
          <Link href={`/tournaments/${tournament.id}`}>{tournament.title}</Link>
        </h3>
        <p className="meta-row">
          <span className="muted">{TOURNAMENT_FORMAT[tournament.format] ?? "—"}</span>
          <span>{formatDateTime(parseApiDateTime(tournament.startDate))}</span>
        </p>
        <p className="meta-row">
          <span className="muted">
            {formatCount(tournament.teamsCount)} از {formatCount(tournament.maxTeams)} تیم
          </span>
          <span className="price">{tournament.entryFee === 0 ? "ورودی رایگان" : formatPrice(tournament.entryFee)}</span>
        </p>
        <div className="tournament-teams-progress" role="img" aria-label={`${formatCount(tournament.teamsCount)} تیم از ${formatCount(tournament.maxTeams)} ثبت شده است`}>
          <span className="tournament-teams-progress-bar" style={{ width: `${teamsPercent}%` }} />
        </div>
      </div>
    </article>
  );
}

export function TournamentList() {
  const [draftQuery, setDraftQuery] = useState("");
  const [provinceId, setProvinceId] = useState<number | null>(null);
  const [cityId, setCityId] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [titleQuery, setTitleQuery] = useState("");
  const [page, setPage] = useState(1);

  // جستجوی باشگاه: متن جستجو فقط برای یافتن باشگاه است؛ انتخاب کاربر به فیلتر clubId تبدیل می‌شود
  const [draftClubQuery, setDraftClubQuery] = useState("");
  const [clubQuery, setClubQuery] = useState("");
  const [clubId, setClubId] = useState<number | null>(null);
  const [clubName, setClubName] = useState<string | null>(null);

  const searchParams = new URLSearchParams({ pageSize: "10" });
  if (clubQuery) searchParams.set("q", clubQuery);
  if (cityId !== null) searchParams.set("cityId", String(cityId));
  const { data: clubResults, error: clubsError, isLoading: isClubsLoading } = useSWR<{ items: ClubListItem[] }>(
    clubQuery || cityId !== null ? proxyPath(`clubs?${searchParams.toString()}`) : null,
    apiFetcher,
  );

  const listQuery = tournamentListQuery({
    cityId,
    clubId,
    status: status ? Number(status) : null,
    q: titleQuery,
    page,
    pageSize: PAGE_SIZE,
  });
  const { data, error, isLoading, isValidating } = useSWR<TournamentPaged>(
    proxyPath(`tournaments${listQuery}`),
    apiFetcher,
    { keepPreviousData: true },
  );

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  function resetPage(patch?: () => void) {
    patch?.();
    setPage(1);
  }

  return (
    <div className="stack-xl">
      <form
        role="search"
        className="filter-bar"
        onSubmit={(event) => {
          event.preventDefault();
          setTitleQuery(draftQuery.trim());
          setClubQuery(draftClubQuery.trim());
          setPage(1);
        }}
      >
        <div className="field grow">
          <label htmlFor="tournament-search-input">عنوان تورنمنت</label>
          <div className="input-group">
            <input
              id="tournament-search-input"
              type="search"
              value={draftQuery}
              placeholder="مثلاً جام پایتخت"
              onChange={(event) => setDraftQuery(event.target.value)}
            />
            <button type="submit" className="btn btn-primary">جستجو</button>
          </div>
        </div>

        <CityPicker
          idPrefix="tournament-filter"
          provinceId={provinceId}
          cityId={cityId}
          provinceEmptyLabel="همه استان‌ها"
          cityEmptyLabel="همه شهرها"
          onProvinceChange={(value) => resetPage(() => {
            setProvinceId(value);
            setCityId(null);
          })}
          onCityChange={(value) => resetPage(() => setCityId(value))}
        />

        <div className="field">
          <label htmlFor="tournament-status">وضعیت</label>
          <select id="tournament-status" value={status} onChange={(event) => resetPage(() => setStatus(event.target.value))}>
            {STATUS_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div className="field grow">
          <label htmlFor="tournament-club-input">نام باشگاه</label>
          <input
            id="tournament-club-input"
            type="search"
            value={draftClubQuery}
            placeholder="مثلاً پدل سنتر"
            onChange={(event) => setDraftClubQuery(event.target.value)}
          />
        </div>
      </form>

      {clubName !== null ? (
        <p className="meta-row">
          <span className="chip">باشگاه: {clubName}</span>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => resetPage(() => {
              setClubId(null);
              setClubName(null);
            })}
          >
            حذف فیلتر باشگاه
          </button>
        </p>
      ) : null}

      {!clubName && (clubQuery || cityId !== null) ? (
        <div className="stack-sm" aria-label="نتیجه‌ی جستجوی باشگاه">
          {clubsError ? <Notice tone="error">{errorMessage(clubsError)}</Notice> : null}
          {isClubsLoading ? <p className="muted small" role="status">در حال جستجوی باشگاه…</p> : null}
          {clubResults && clubResults.items.length === 0 ? (
            <p className="muted small">باشگاهی با این نام پیدا نشد.</p>
          ) : null}
          <ul className="chips">
            {clubResults?.items.map((club) => (
              <li key={club.id}>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={clubId === club.id}
                  onClick={() => resetPage(() => {
                    setClubId(club.id);
                    setClubName(club.name);
                  })}
                >
                  {club.name} ({club.cityName})
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div aria-live="polite" aria-busy={isValidating} className="stack-xl">
        {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}

        {isLoading && !data ? (
          <>
            <p className="sr-only" role="status">در حال دریافت تورنمنت‌ها</p>
            <div className="grid-cards" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="card skeleton-card" />
              ))}
            </div>
          </>
        ) : null}

        {data && data.items.length === 0 ? (
          <div className="empty-state">
            <h2 className="h4">تورنمنتی با این مشخصات پیدا نشد</h2>
            <p className="muted">فیلترها را تغییر دهید یا بعداً دوباره سر بزنید.</p>
          </div>
        ) : null}

        {data && data.items.length > 0 ? (
          <>
            <p className="muted small">{formatCount(data.total)} تورنمنت پیدا شد</p>
            <ul className="grid-cards">
              {data.items.map((tournament) => (
                <li key={tournament.id}>
                  <TournamentCardItem tournament={tournament} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>

      {data && totalPages > 1 ? (
        <nav className="pagination" aria-label="صفحه‌بندی تورنمنت‌ها">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
          >
            صفحه قبل
          </button>
          <span className="muted small">
            صفحه {formatCount(page)} از {formatCount(totalPages)}
          </span>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
          >
            صفحه بعد
          </button>
        </nav>
      ) : null}
    </div>
  );
}
