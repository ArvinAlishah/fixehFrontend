"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { UserAvatar } from "@/components/ui/user-avatar";
import { errorMessage } from "@/lib/errors";
import { apiFetcher } from "@/lib/fetcher";
import { SOCIAL_PAGE_SIZE, type Followee, type Paged } from "@/lib/social";

type FollowListProps = {
  profileId: number;
  kind: "followers" | "following";
};

function listPath(profileId: number, kind: "followers" | "following", page: number): string {
  return `social/profiles/${profileId}/${kind}?page=${page}&pageSize=${SOCIAL_PAGE_SIZE}`;
}

export function FollowList({ profileId, kind }: FollowListProps) {
  const [page, setPage] = useState(1);
  const { data, error, isLoading } = useSWR<Paged<Followee>>(
    proxyPathKey(profileId, kind, page),
    apiFetcher,
  );

  if (isLoading) return <p className="muted">در حال دریافت فهرست…</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data) return null;

  const people = data.items ?? [];
  if (people.length === 0) {
    return <p className="muted">{kind === "followers" ? "هنوز فالووری ندارد." : "هنوز کسی را پیگیری نکرده."}</p>;
  }

  const totalPages = Math.max(1, Math.ceil(data.totalCount / Math.max(1, data.pageSize)));
  const title = kind === "followers" ? "فالوورها" : "پیگیری‌شده‌ها";

  return (
    <section aria-label={title}>
      <h3>{title}</h3>
      <ul className="follow-list">
        {people.map((person) => (
          <li key={person.profileId}>
            <Link href={`/players/${person.profileId}`} className="follow-row">
              <UserAvatar src={person.avatarUrl} name={person.displayName ?? person.username} size={36} />
              <span className="follow-name">
                {person.displayName ?? person.username ?? `بازیکن ${person.profileId}`}
              </span>
              {person.username ? <span dir="ltr" className="muted small">@{person.username}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
      {totalPages > 1 ? (
        <div className="pager">
          <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            قبلی
          </button>
          <span className="muted small">صفحه {data.page} از {totalPages}</span>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            بعدی
          </button>
        </div>
      ) : null}
    </section>
  );
}

function proxyPathKey(profileId: number, kind: "followers" | "following", page: number): string {
  return `/api/proxy/${listPath(profileId, kind, page)}`;
}
