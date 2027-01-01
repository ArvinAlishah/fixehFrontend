import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourtBookingPanel } from "@/components/courts/court-booking-panel";
import { CourtSchematicSvg } from "@/components/courts/court-schematic-svg";
import { RatingBadge } from "@/components/reviews/rating-summary";
import { ReviewsSection } from "@/components/reviews/reviews-section";
import { JsonLd } from "@/components/seo/json-ld";
import { OtherCourts, type OtherCourt } from "@/components/courts/other-courts";
import { ImageSlider } from "@/components/ui/image-slider";
import { fetchPublic } from "@/lib/api";
import {
  courtDetailImages,
  normalizeClubStorefront,
  normalizeCourtDetail,
  normalizeCourtSpecs,
  normalizeSlotMatrix,
  type CourtDetail,
} from "@/lib/court-api";
import { buildMapUrl, formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import {
  emptyReviewSummary,
  normalizeReviewList,
  normalizeReviewSummary,
  type PublicReview,
  type ReviewListResult,
  type ReviewSummary,
} from "@/lib/reviews";
import { buildCourtJsonLd } from "@/lib/seo";
import { tehranDateKey } from "@/lib/jalali";
import "@/components/courts/courts.css";

type CourtPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

async function loadCourt(rawId: string): Promise<CourtDetail | null> {
  const courtId = Number(rawId);
  if (!Number.isInteger(courtId) || courtId <= 0) return null;
  try {
    const raw = await fetchPublic<unknown>(`courts/${courtId}`, 60);
    return normalizeCourtDetail(raw);
  } catch {
    return null;
  }
}

async function loadCourtReviews(courtId: number): Promise<{ summary: ReviewSummary; list: ReviewListResult }> {
  const [summaryRaw, listRaw] = await Promise.all([
    fetchPublic<unknown>(`reviews/summary?targetType=Court&targetId=${courtId}`, 30).catch(() => null),
    fetchPublic<unknown>(`reviews?targetType=Court&targetId=${courtId}&page=1&pageSize=10`, 30).catch(() => null),
  ]);
  return {
    summary: summaryRaw ? normalizeReviewSummary(summaryRaw) : emptyReviewSummary(),
    list: normalizeReviewList(listRaw),
  };
}

async function loadOtherCourts(clubId: number, currentId: number): Promise<OtherCourt[]> {
  if (clubId <= 0) return [];
  try {
    const store = normalizeClubStorefront(await fetchPublic<unknown>(`clubs/${clubId}/storefront`, 60));
    const today = tehranDateKey(new Date());
    return await Promise.all(
      (store?.courts ?? [])
        .filter((item) => item.id !== currentId)
        .map(async (item) => {
          const matrix = await fetchPublic<unknown>(`courts/${item.id}/slot-matrix?date=${today}`, 30)
            .then(normalizeSlotMatrix)
            .catch(() => null);
          const slots = matrix?.groups.flatMap((group) => group.slots) ?? [];
          const free = slots.filter((slot) => slot.status === "free").length;
          return {
            id: item.id,
            name: item.name,
            price: formatPrice(item.hourlyRate),
            image: resolveMediaUrl(item.imageUrl),
            status: slots.length === 0 ? "" : free > 0 ? `${formatCount(free)} ساعت آزاد امروز` : "امروز پر است",
          };
        }),
    );
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: CourtPageProps): Promise<Metadata> {
  const court = await loadCourt((await params).id);
  if (!court) return { title: "زمین پیدا نشد" };
  const title = `${court.name}${court.clubName ? ` - ${court.clubName}` : ""}`;
  const description =
    court.description ||
    `رزرو آنلاین ${court.name}${court.clubName ? ` در ${court.clubName}` : ""}${
      court.cityName ? `، ${court.cityName}` : ""
    } با مشاهده ساعت‌های خالی و قیمت.`;
  return {
    title,
    description,
    alternates: { canonical: `/courts/${court.id}` },
    openGraph: { title, description, type: "website" },
  };
}

function firstString(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : Array.isArray(value) ? value[0] ?? "" : "";
}

export default async function CourtPage({ params, searchParams }: CourtPageProps) {
  const [resolvedParams, resolvedSearch] = await Promise.all([params, searchParams]);
  const court = await loadCourt(resolvedParams.id);
  if (!court) notFound();

  const { summary, list } = await loadCourtReviews(court.id);
  const otherCourts = await loadOtherCourts(court.clubId, court.id);
  const directionsUrl = buildMapUrl(court.latitude ?? null, court.longitude ?? null);
  const specs = normalizeCourtSpecs(court.specs);
  const rawImages = courtDetailImages(court)
    .map((image) => resolveMediaUrl(image.url))
    .filter((src): src is string => Boolean(src));
  const slides = rawImages.map((src, index) => ({
    src,
    alt: `${court.name} - تصویر ${index + 1}`,
  }));

  const todayKey = tehranDateKey(new Date());
  const rawDate = firstString(resolvedSearch.date);
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) && rawDate >= todayKey ? rawDate : undefined;
  const rawTime = firstString(resolvedSearch.time) || firstString(resolvedSearch.startTime);
  const initialTime = /^\d{1,2}:\d{2}/.test(rawTime) ? rawTime : undefined;

  const reviewsForSeo: PublicReview[] = list.items;
  const jsonLd = buildCourtJsonLd(court, summary, reviewsForSeo);
  const ratingValue =
    summary.reviewCount > 0
      ? summary.averageRating
      : court.ratingCount && court.ratingCount > 0
        ? court.averageRating ?? null
        : null;
  const ratingCount = summary.reviewCount > 0 ? summary.reviewCount : court.ratingCount ?? 0;

  return (
    <article className="container fxc-page fxc-v2" data-back-href={court.clubId > 0 ? `/clubs/${court.clubId}` : "/clubs"}>
      <JsonLd data={jsonLd} />

      <nav aria-label="مسیر صفحه" className="fxc-crumbs">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">/</span>
        <Link href="/clubs">باشگاه‌ها</Link>
        {court.clubId > 0 ? (
          <>
            <span aria-hidden="true">/</span>
            <Link href={`/clubs/${court.clubId}`}>{court.clubName || "غرفه باشگاه"}</Link>
          </>
        ) : null}
        <span aria-hidden="true">/</span>
        <span aria-current="page">{court.name}</span>
      </nav>

      <div className="fxc-layout">
        <aside id="fxc-aside" className="fxc-aside" aria-label="رزرو شما" />
        <div className="fxc-main">
      <div className="fxc-hero">
        <div className="fxc-gallery">
          {slides.length > 0 ? (
            <ImageSlider images={slides} label={`تصاویر ${court.name}`} ratio="16 / 9" />
          ) : (
            <div className="fxc-gallery-placeholder">تصویری برای این زمین ثبت نشده است</div>
          )}
        </div>

        <div className="fxc-summary-card">
          <h1 className="fxc-title">{court.name}</h1>
          {court.clubId > 0 ? (
            <Link href={`/clubs/${court.clubId}`} className="fxc-club-link">
              {court.clubName || "مشاهده باشگاه"}
            </Link>
          ) : null}
          <div className="fxc-meta">
            {court.cityName ? <span>{court.cityName}</span> : null}
            {court.sportName ? <span>{court.sportName}</span> : null}
            {typeof court.isIndoor === "boolean" ? <span>{court.isIndoor ? "سرپوشیده" : "روباز"}</span> : null}
            <RatingBadge rating={ratingValue} count={ratingCount} />
          </div>
          <div className="fxc-price-row">
            <span className="fxc-price-label">اجاره هر ساعت</span>
            <span className="fxc-price-value">{formatPrice(court.hourlyRate)}</span>
          </div>
          {court.features.length > 0 ? (
            <ul className="fxc-chips" aria-label="امکانات زمین">
              {court.features.map((feature) => (
                <li key={feature} className="fxc-chip">
                  {feature}
                </li>
              ))}
            </ul>
          ) : null}
          {court.clubId > 0 ? (
            <Link href={`/clubs/${court.clubId}`} className="fxc-booth-link">
              مشاهده غرفه باشگاه ←
            </Link>
          ) : null}
        </div>
      </div>

      <CourtBookingPanel court={court} initialDate={initialDate} initialTime={initialTime} />

      <section className="fxc-section" aria-label="مشخصات زمین">
        <h2 className="fxc-section-title">درباره زمین و مشخصات</h2>
        <div className="fxc-about-grid">
          <div className="fxc-schematic">
            <CourtSchematicSvg title={court.name} isIndoor={court.isIndoor} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {court.description ? <p className="fxc-description">{court.description}</p> : null}
            {specs.length > 0 ? (
              <ul className="fxc-specs" aria-label="مشخصات فنی زمین">
                {specs.map((spec, index) => (
                  <li key={`${spec.label}-${index}`} className="fxc-spec">
                    <span className="fxc-spec-label">{spec.label}</span>
                    <span className="fxc-spec-value">{spec.value}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {court.address || directionsUrl ? (
              <div className="fxc-address">
                <div>
                  <span>نشانی</span>
                  <p>{court.address || court.cityName}</p>
                </div>
                {directionsUrl ? (
                  <a href={directionsUrl} target="_blank" rel="noreferrer" className="fxc-ghost">مسیریابی</a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {otherCourts.length > 0 ? <OtherCourts courts={otherCourts} /> : null}

      <ReviewsSection
        formInDialog
        targetType="Court"
        targetId={court.id}
        targetName={court.name}
        initialSummary={summary}
        initialList={list}
      />
        </div>
      </div>
    </article>
  );
}
