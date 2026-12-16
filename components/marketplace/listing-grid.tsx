"use client";

import Link from "next/link";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatPrice, resolveMediaUrl } from "@/lib/format";
import type { ListingCard } from "@/lib/marketplace";
import type { Paged } from "@/lib/types";

export function ListingGrid() {
  const { data, error, isLoading } = useSWR<Paged<ListingCard>>(proxyPath("listings"), apiFetcher);

  if (isLoading) return <p className="muted">در حال بارگذاری...</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data || data.items.length === 0) return <Notice>هنوز آگهی‌ای منتشر نشده است.</Notice>;

  return (
    <ul className="listing-grid">
      {data.items.map((listing) => {
        const imageUrl = resolveMediaUrl(listing.mainImageUrl);
        return (
          <li key={listing.id}>
            <article className="panel stack-sm">
              <Link href={`/marketplace/${listing.id}`} className="listing-cover">
                {imageUrl ? <img src={imageUrl} alt={listing.title} /> : <span aria-hidden="true">{listing.title.charAt(0)}</span>}
              </Link>
              <h3>
                <Link href={`/marketplace/${listing.id}`}>{listing.title}</Link>
              </h3>
              <p className="muted small">{listing.cityName}</p>
              <p className="price">
                {formatPrice(listing.price)}
                {listing.isNegotiable ? <span className="muted small"> (قابل مذاکره)</span> : null}
              </p>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
