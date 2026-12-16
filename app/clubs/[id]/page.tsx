import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchPublic } from "@/lib/api";
import type { ClubStorefront } from "@/lib/storefront";
import { StorefrontAbout } from "@/components/storefront/storefront-about";
import { StorefrontCourts } from "@/components/storefront/storefront-courts";
import { StorefrontGallery } from "@/components/storefront/storefront-gallery";
import { StorefrontHero } from "@/components/storefront/storefront-hero";
import { StorefrontOpenMatches } from "@/components/storefront/storefront-open-matches";
import { StorefrontSlider } from "@/components/storefront/storefront-slider";
import { StorefrontStore } from "@/components/storefront/storefront-store";
import { StorefrontReviews } from "@/components/storefront/storefront-reviews";
import { StorefrontTabs } from "@/components/storefront/storefront-tabs";
import { StorefrontTournaments } from "@/components/storefront/storefront-tournaments";
import "@/components/storefront/storefront.css";

type ClubPageProps = { params: Promise<{ id: string }> };

const STOREFRONT_REVALIDATE_SECONDS = 120;
const DESCRIPTION_MAX_LENGTH = 160;

async function loadStorefront(rawId: string): Promise<ClubStorefront | null> {
  const clubId = Number(rawId);
  if (!Number.isInteger(clubId) || clubId <= 0) return null;
  // fetchPublic فقط برای ۴۰۴ مقدار null برمی‌گرداند؛ خطای قطعی بک‌اند بالا می‌رود تا مرز خطا نمایش داده شود، نه ۴۰۴ گمراه‌کننده
  return fetchPublic<ClubStorefront>(`clubs/${clubId}/storefront`, STOREFRONT_REVALIDATE_SECONDS);
}

export async function generateMetadata({ params }: ClubPageProps): Promise<Metadata> {
  const storefront = await loadStorefront((await params).id);
  if (!storefront) return { title: "باشگاه پیدا نشد" };

  const { club } = storefront;
  return {
    title: `${club.name} | ${club.cityName}`,
    description: club.description?.slice(0, DESCRIPTION_MAX_LENGTH) ?? `رزرو زمین و بازی در ${club.name}`,
  };
}

export default async function ClubStorefrontPage({ params }: ClubPageProps) {
  const storefront = await loadStorefront((await params).id);
  if (!storefront) notFound();

  const { club, courts, tournaments, openMatches, reviews } = storefront;

  return (
    <div className="sf-page">
      <StorefrontHero club={club} />
      <StorefrontSlider images={club.images} clubName={club.name} />
      <StorefrontTabs />
      <div className="container sf-layout">
        <div className="sf-main">
          <StorefrontCourts courts={courts} />
          <StorefrontStore clubId={club.id} />
          <StorefrontTournaments tournaments={tournaments} />
          <StorefrontOpenMatches matches={openMatches} />
          <StorefrontGallery images={club.images} clubName={club.name} />
          <StorefrontReviews reviews={reviews} />
        </div>
        <StorefrontAbout club={club} />
      </div>
    </div>
  );
}
