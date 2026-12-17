import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingWidget } from "@/components/booking-widget";
import { Notice } from "@/components/notice";
import { ImageSlider } from "@/components/ui/image-slider";
import { fetchPublic } from "@/lib/api";
import {
  addDaysToKey,
  formatCount,
  formatPrice,
  formatRating,
  parseApiDateTime,
  resolveMediaUrl,
  toDateKey,
} from "@/lib/format";
import { isSignedIn } from "@/lib/session";
import type { CourtDetail } from "@/lib/types";

type CourtPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const BOOKING_DAYS_AHEAD = 7;

function parseBookingSelection(searchParams: Record<string, string | string[] | undefined>) {
  const todayKey = toDateKey(new Date());
  const allowedDates = new Set(
    Array.from({ length: BOOKING_DAYS_AHEAD }, (_, offset) => addDaysToKey(todayKey, offset)),
  );
  const rawDate = typeof searchParams.date === "string" ? searchParams.date : "";
  const date = allowedDates.has(rawDate) ? rawDate : undefined;
  const rawStartTime = typeof searchParams.startTime === "string" ? searchParams.startTime : "";
  const startTime =
    date && rawStartTime && !Number.isNaN(parseApiDateTime(rawStartTime).getTime()) ? rawStartTime : undefined;
  return { date, startTime };
}

async function loadCourt(rawId: string): Promise<CourtDetail | null> {
  const courtId = Number(rawId);
  if (!Number.isInteger(courtId) || courtId <= 0) return null;
  try {
    return await fetchPublic<CourtDetail>(`courts/${courtId}`, 120);
  } catch {
    // قطعی موقت بک‌اند نباید کل صفحه را با خطای ۵۰۰ بشکند
    return null;
  }
}

export async function generateMetadata({ params }: CourtPageProps): Promise<Metadata> {
  const court = await loadCourt((await params).id);
  if (!court) return { title: "زمین پیدا نشد" };
  return {
    title: `${court.card.name} - ${court.card.clubName}`,
    description: court.description ?? `رزرو ${court.card.name} در ${court.card.clubName}`,
  };
}

export default async function CourtPage({ params, searchParams }: CourtPageProps) {
  const [resolvedParams, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const court = await loadCourt(resolvedParams.id);
  if (!court) notFound();

  const [signedIn] = await Promise.all([isSignedIn()]);
  const { date: initialDate, startTime: initialStartTime } = parseBookingSelection(resolvedSearchParams);
  const imageUrl = resolveMediaUrl(court.card.imageUrl ?? court.images[0]?.imageUrl);
  const slides = [...court.images]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((image, index) => ({ src: resolveMediaUrl(image.imageUrl) ?? "", alt: `${court.card.name} - تصویر ${index + 1}` }))
    .filter((slide) => slide.src);

  return (
    <article className="container stack-xl">
      <nav aria-label="مسیر صفحه" className="small muted">
        <Link href={`/clubs/${court.card.clubId}`}>{court.card.clubName}</Link>
        <span aria-hidden="true"> / </span>
        <span>{court.card.name}</span>
      </nav>

      <div className="detail-layout">
        <div className="detail-main">
          {slides.length > 1 ? <ImageSlider images={slides} label={`عکس‌های ${court.card.name}`} ratio="16 / 9" /> : null}
          <div className="detail-cover" hidden={slides.length > 1}>
            {imageUrl ? (
              <img src={imageUrl} alt={court.card.name} />
            ) : (
              <div className="media-placeholder" aria-hidden="true">
                {court.card.name.charAt(0)}
              </div>
            )}
          </div>

          <header className="stack">
            <p className="eyebrow">
              {court.card.clubName} · {court.card.cityName}
            </p>
            <h1>{court.card.name}</h1>
            <p className="meta-row">
              <span>★ {formatRating(court.card.averageRating)}</span>
              <span className="muted">({formatCount(court.card.ratingCount)} نظر)</span>
              <span className="price">{formatPrice(court.card.hourlyRate)} در ساعت</span>
            </p>
            {court.card.features.length > 0 ? (
              <ul className="chips" aria-label="امکانات زمین">
                {court.card.features.map((feature) => (
                  <li key={feature} className="chip">
                    {feature}
                  </li>
                ))}
              </ul>
            ) : null}
            {court.description ? <p className="lead">{court.description}</p> : null}
          </header>

          <section className="stack" aria-labelledby="reviews-heading">
            <h2 id="reviews-heading" className="h3">
              نظرات بازیکنان
            </h2>
            {court.reviews.length === 0 ? (
              <Notice>هنوز نظری ثبت نشده است.</Notice>
            ) : (
              <ul className="review-list">
                {court.reviews.map((review, index) => (
                  <li key={`${review.playerName}-${index}`} className="review stack-sm">
                    <div className="row between">
                      <strong>{review.playerName}</strong>
                      <span aria-label={`امتیاز ${formatRating(review.rating)} از ۵`}>
                        ★ {formatRating(review.rating)}
                      </span>
                    </div>
                    {review.comment ? <p className="muted">{review.comment}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

        </div>

        <aside className="detail-aside" aria-label="رزرو">
          <div className="panel">
            <BookingWidget
              courtId={court.card.id}
              isSignedIn={signedIn}
              minimumBookingPayment={court.minimumBookingPayment}
              initialDate={initialDate}
              initialStartTime={initialStartTime}
            />
          </div>
        </aside>
      </div>
    </article>
  );
}
