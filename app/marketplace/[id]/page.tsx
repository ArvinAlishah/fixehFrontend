import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchPublic } from "@/lib/api";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import type { ListingDetail } from "@/lib/marketplace";

type ListingPageProps = { params: Promise<{ id: string }> };

async function loadListing(rawId: string): Promise<ListingDetail | null> {
  const listingId = Number(rawId);
  if (!Number.isInteger(listingId) || listingId <= 0) return null;
  return fetchPublic<ListingDetail>(`listings/${listingId}`, 60);
}

export async function generateMetadata({ params }: ListingPageProps): Promise<Metadata> {
  const listing = await loadListing((await params).id);
  if (!listing) return { title: "آگهی پیدا نشد" };
  return { title: listing.title, description: listing.description?.slice(0, 160) ?? listing.title };
}

export default async function ListingPage({ params }: ListingPageProps) {
  const listing = await loadListing((await params).id);
  if (!listing) notFound();

  const images = listing.imageUrls.map((url) => resolveMediaUrl(url)).filter((url): url is string => Boolean(url));
  const specs: { label: string; value: string }[] = [
    { label: "شهر", value: listing.cityName },
    { label: "فروشنده", value: listing.sellerName },
    ...(listing.areaSquareMeters !== null
      ? [{ label: "متراژ", value: `${formatCount(listing.areaSquareMeters)} متر مربع` }]
      : []),
    ...(listing.courtsCount !== null ? [{ label: "تعداد زمین", value: formatCount(listing.courtsCount) }] : []),
    ...(listing.sharePercent !== null ? [{ label: "درصد سهم", value: `${formatCount(listing.sharePercent)}٪` }] : []),
  ];

  return (
    <article className="container stack-xl">
      <nav aria-label="مسیر صفحه" className="small muted">
        <Link href="/marketplace">بازار</Link>
        <span aria-hidden="true"> / </span>
        <span>{listing.title}</span>
      </nav>

      <div className="detail-layout">
        <div className="detail-main stack">
          <div className="detail-cover">
            {images[0] ? (
              <img src={images[0]} alt={listing.title} />
            ) : (
              <div className="media-placeholder" aria-hidden="true">
                {listing.title.charAt(0)}
              </div>
            )}
          </div>
          {images.length > 1 ? (
            <ul className="row" aria-label="تصاویر بیشتر">
              {images.slice(1).map((url) => (
                <li key={url}>
                  <img src={url} alt="" width={96} height={72} />
                </li>
              ))}
            </ul>
          ) : null}
          <header className="stack-sm">
            <h1>{listing.title}</h1>
            <p className="price">
              {formatPrice(listing.price)}
              {listing.isNegotiable ? <span className="muted small"> (قابل مذاکره)</span> : null}
            </p>
          </header>
          {listing.description ? <p className="lead">{listing.description}</p> : null}
        </div>

        <aside className="detail-aside" aria-label="مشخصات">
          <dl className="panel stack-sm">
            {specs.map((spec) => (
              <div key={spec.label} className="row between">
                <dt className="muted">{spec.label}</dt>
                <dd>{spec.value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </article>
  );
}
