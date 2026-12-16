"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import type { CoachCard, Paged } from "@/lib/coaches";
import "./coaches.css";

const PAGE_SIZE = 12;

export function CoachAvatar({ name, url }: { name: string; url: string | null }) {
  const src = resolveMediaUrl(url);
  return <span className="coach-avatar" aria-hidden="true">{src ? <img src={src} alt="" /> : name.charAt(0)}</span>;
}

export function CoachList() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q.trim()) query.set("q", q.trim());
  const { data, error, isLoading } = useSWR<Paged<CoachCard>>(proxyPath(`coaches?${query}`), apiFetcher);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="stack">
      <div className="field" style={{ maxWidth: 360 }}>
        <label htmlFor="coach-q">جستجوی مربی</label>
        <input id="coach-q" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="نام یا تخصص" />
      </div>

      {isLoading ? <p className="muted" role="status">در حال دریافت مربیان…</p> : null}
      {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
      {data && data.items.length === 0 ? <p className="muted">مربی‌ای پیدا نشد.</p> : null}

      {data && data.items.length > 0 ? (
        <ul className="coach-grid">
          {data.items.map((c) => (
            <li key={c.id}>
              <Link href={`/coaches/${c.id}`} className="coach-card">
                <div className="coach-head">
                  <CoachAvatar name={c.name} url={c.avatarUrl} />
                  <div><p className="b">{c.name}</p><p className="muted small">{c.cityName ?? "—"}</p></div>
                </div>
                <p className="small">{c.specialization}</p>
                <p className="muted small">
                  {formatCount(c.experienceYears)} سال سابقه • {formatCount(c.totalStudents)} دانش‌آموز
                  {c.reviewCount > 0 ? ` • ★ ${formatCount(Number(c.averageRating.toFixed(1)))}` : ""}
                </p>
                <p className="b">{formatPrice(c.hourlyRate)} <span className="muted small">در ساعت</span></p>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {data && pages > 1 ? (
        <nav className="row" aria-label="صفحه‌بندی">
          <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
          <span className="muted small">صفحه {formatCount(page)} از {formatCount(pages)}</span>
          <button type="button" className="btn btn-ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>بعدی</button>
        </nav>
      ) : null}
    </div>
  );
}
