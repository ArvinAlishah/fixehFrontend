import type { Metadata } from "next";
import Link from "next/link";
import { ListingGrid } from "@/components/marketplace/listing-grid";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "بازار زمین و باشگاه",
  description: "خرید و فروش زمین، باشگاه و سهم در پدل.",
};

export default async function MarketplacePage() {
  const signedIn = await isSignedIn();

  return (
    <div className="container stack-xl">
      <header className="stack-sm">
        <p className="eyebrow">بازار</p>
        <h1>آگهی‌های خرید و فروش</h1>
        <p className="muted">زمین، باشگاه یا سهم سرمایه‌گذاری را پیدا کنید.</p>
      </header>
      {signedIn ? (
        <div className="row" aria-label="اقدامات فروشنده">
          <Link className="btn btn-ghost" href="/marketplace/mine">آگهی‌های من</Link>
          <Link className="btn btn-primary" href="/marketplace/new">ثبت آگهی جدید</Link>
        </div>
      ) : null}
      <ListingGrid />
      <section className="banner-card" aria-labelledby="ball-banner-heading">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="banner-card-img"
          src="/banners/ball.webp"
          alt="قوطی توپ‌های پدل نئونی"
          loading="lazy"
        />
        <span className="banner-card-shade" aria-hidden="true" />
        <div className="banner-card-content">
          <p className="eyebrow">مخصوص زمین پدل</p>
          <h2 id="ball-banner-heading">توپ تازه، بازی تازه</h2>
          <p>تجهیزات و توپ‌های مخصوص پدل را از فروشگاه باشگاه‌ها سفارش بدهید.</p>
          <Link className="btn btn-primary btn-lg" href="/clubs">دیدن باشگاه‌ها</Link>
        </div>
      </section>
    </div>
  );
}
