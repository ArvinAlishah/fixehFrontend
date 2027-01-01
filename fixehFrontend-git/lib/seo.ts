import type { CourtDetail } from "./court-api";
import { courtDetailImages } from "./court-api";
import type { PublicReview, ReviewSummary } from "./reviews";
import type { StorefrontClub } from "./storefront";

export type JsonLdObject = Record<string, unknown>;

function siteBase(): string | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.origin;
  } catch {
    return null;
  }
}

export function absoluteSiteUrl(path: string): string | undefined {
  const base = siteBase();
  if (!base) return undefined;
  try {
    return new URL(path, `${base}/`).toString();
  } catch {
    return undefined;
  }
}

function toNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildAggregateRating(summary: ReviewSummary | null | undefined): JsonLdObject | null {
  if (!summary || summary.reviewCount <= 0) return null;
  const average = toNumber(summary.averageRating);
  if (average === null) return null;
  return {
    "@type": "AggregateRating",
    ratingValue: Math.round(average * 10) / 10,
    reviewCount: summary.reviewCount,
    bestRating: 5,
    worstRating: 1,
  };
}

function buildReviews(reviews: PublicReview[] | null | undefined): JsonLdObject[] {
  if (!Array.isArray(reviews) || reviews.length === 0) return [];
  return reviews
    .filter((review) => review && review.rating >= 1 && review.rating <= 5)
    .slice(0, 10)
    .map((review) => ({
      "@type": "Review",
      author: { "@type": "Person", name: review.authorName || "کاربر فیکسه" },
      reviewRating: {
        "@type": "Rating",
        ratingValue: review.rating,
        bestRating: 5,
        worstRating: 1,
      },
      ...(review.comment ? { reviewBody: review.comment } : {}),
      ...(review.createdAt ? { datePublished: review.createdAt } : {}),
    }));
}

function attachRatings(node: JsonLdObject, summary: ReviewSummary | null | undefined, reviews: PublicReview[] | null | undefined) {
  if (!summary || summary.reviewCount <= 0) return node;
  const aggregateRating = buildAggregateRating(summary);
  const review = buildReviews(reviews);
  if (aggregateRating) node.aggregateRating = aggregateRating;
  if (review.length > 0) node.review = review;
  return node;
}

export function buildClubJsonLd(
  club: StorefrontClub,
  summary: ReviewSummary | null | undefined,
  reviews: PublicReview[] | null | undefined,
): JsonLdObject {
  const images = club.images
    .map((image) => absoluteSiteUrl(image.imageUrl))
    .filter((url): url is string => Boolean(url));
  const url = absoluteSiteUrl(`/clubs/${club.id}`);
  const node: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "SportsActivityLocation",
    name: club.name,
    ...(club.description ? { description: club.description } : {}),
    address: {
      "@type": "PostalAddress",
      ...(club.address ? { streetAddress: club.address } : {}),
      ...(club.cityName ? { addressLocality: club.cityName } : {}),
      addressCountry: "IR",
    },
    ...(club.phoneNumber ? { telephone: club.phoneNumber } : {}),
    ...(url ? { url } : {}),
    ...(images.length > 0 ? { image: images } : {}),
    ...(club.latitude !== null && club.longitude !== null
      ? { geo: { "@type": "GeoCoordinates", latitude: club.latitude, longitude: club.longitude } }
      : {}),
  };
  return attachRatings(node, summary, reviews);
}

export function buildCourtJsonLd(
  court: CourtDetail,
  summary: ReviewSummary | null | undefined,
  reviews: PublicReview[] | null | undefined,
): JsonLdObject {
  const url = absoluteSiteUrl(`/courts/${court.id}`);
  const images = courtDetailImages(court)
    .map((image) => absoluteSiteUrl(image.url))
    .filter((value): value is string => Boolean(value));
  const priceToman = Math.max(0, court.hourlyRate);
  const priceRial = Math.round(priceToman * 10);
  const node: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": ["Service", "SportsActivityLocation"],
    name: court.name,
    serviceType: "رزرو زمین ورزشی",
    provider: {
      "@type": "SportsActivityLocation",
      name: court.clubName || "باشگاه",
      ...(court.phoneNumber ? { telephone: court.phoneNumber } : {}),
      ...(court.clubId > 0 ? { url: absoluteSiteUrl(`/clubs/${court.clubId}`) } : {}),
    },
    areaServed: court.cityName || undefined,
    ...(court.description ? { description: court.description } : {}),
    ...(url ? { url } : {}),
    ...(images.length > 0 ? { image: images } : {}),
    offers: {
      "@type": "Offer",
      price: priceRial,
      priceCurrency: "IRR",
      availability: "https://schema.org/InStock",
      ...(url ? { url } : {}),
    },
  };
  return attachRatings(node, summary, reviews);
}
