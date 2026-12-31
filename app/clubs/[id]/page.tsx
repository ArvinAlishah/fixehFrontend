import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClubBooth } from "@/components/club/club-booth";
import { JsonLd } from "@/components/seo/json-ld";
import { fetchPublic } from "@/lib/api";
import { normalizeClubStorefront } from "@/lib/court-api";
import { tehranDateKey } from "@/lib/jalali";
import {
  emptyReviewSummary,
  normalizeReviewList,
  normalizeReviewSummary,
  type ReviewListResult,
  type ReviewSummary,
} from "@/lib/reviews";
import { buildClubJsonLd } from "@/lib/seo";
import type { ClubStorefront } from "@/lib/storefront";

type ClubPageProps = {
  params: Promise<{ id: string }>;
};

async function loadStorefront(rawId: string): Promise<ClubStorefront | null> {
  const clubId = Number(rawId);
  if (!Number.isInteger(clubId) || clubId <= 0) return null;
  try {
    const raw = await fetchPublic<unknown>(`clubs/${clubId}/storefront`, 60);
    return normalizeClubStorefront(raw);
  } catch {
    return null;
  }
}

async function loadClubReviews(clubId: number): Promise<{ summary: ReviewSummary; list: ReviewListResult }> {
  const [summaryRaw, listRaw] = await Promise.all([
    fetchPublic<unknown>(`reviews/summary?targetType=Club&targetId=${clubId}`, 30).catch(() => null),
    fetchPublic<unknown>(`reviews?targetType=Club&targetId=${clubId}&page=1&pageSize=10`, 30).catch(() => null),
  ]);
  return {
    summary: summaryRaw ? normalizeReviewSummary(summaryRaw) : emptyReviewSummary(),
    list: normalizeReviewList(listRaw),
  };
}

export async function generateMetadata({ params }: ClubPageProps): Promise<Metadata> {
  const storefront = await loadStorefront((await params).id);
  if (!storefront) return { title: "باشگاه پیدا نشد" };
  const { club } = storefront;
  const title = `${club.name}${club.cityName ? ` - ${club.cityName}` : ""}`;
  const description =
    club.description ||
    `غرفه ${club.name} در فیکسه: رزرو زمین، خرید تجهیزات و مشاهده نظرات کاربران.${
      club.cityName ? ` ${club.cityName}.` : ""
    }`;
  return {
    title,
    description,
    alternates: { canonical: `/clubs/${club.id}` },
    openGraph: { title, description, type: "website" },
  };
}

export default async function ClubPage({ params }: ClubPageProps) {
  const storefront = await loadStorefront((await params).id);
  if (!storefront) notFound();
  const { club } = storefront;
  const { summary, list } = await loadClubReviews(club.id);
  const date = tehranDateKey(new Date());
  const jsonLd = buildClubJsonLd(club, summary, list.items);

  return (
    <main className="container">
      <JsonLd data={jsonLd} />
      <nav aria-label="مسیر صفحه" className="small muted" style={{ display: "flex", gap: 6, marginBottom: 14 }}>
        <Link href="/">خانه</Link>
        <span aria-hidden="true">/</span>
        <Link href="/clubs">باشگاه‌ها</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{club.name}</span>
      </nav>
      <ClubBooth
        storefront={storefront}
        date={date}
        initialSummary={summary}
        initialReviews={list}
      />
    </main>
  );
}
