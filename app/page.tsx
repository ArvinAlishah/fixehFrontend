import type { Metadata } from "next";
import Link from "next/link";
import { ClubCard } from "@/components/club-card";
import { ServicesHub } from "@/components/shell/services-hub";
import { PUBLIC_SERVICES } from "@/components/shell/nav-config";
import { CourtCard } from "@/components/court-card";
import { Notice } from "@/components/notice";
import { ImageSlider, type SliderImage } from "@/components/ui/image-slider";
import { fetchPublic } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/format";
import type { HomeData, HomeSlide } from "@/lib/types";

export const metadata: Metadata = {
  title: "رزرو زمین پدل",
};

const TRUST_POINTS = [
  "تأیید فوری رزرو",
  "پرداخت امن آنلاین",
  "لغو رایگان تا ۴۸ ساعت قبل",
  "باشگاه‌های تأییدشده",
];

const HOW_IT_WORKS = [
  {
    step: "۱",
    title: "زمین و ساعت خالی را انتخاب کن",
    text: "بر اساس شهر، قیمت و امکانات مقایسه کن؛ ساعت‌های خالی همان لحظه به‌روز است.",
  },
  {
    step: "۲",
    title: "چند کلیک پرداخت کن",
    text: "پرداخت آنلاین یا از کیف پول؛ رزرو همان لحظه قطعی می‌شود.",
  },
  {
    step: "۳",
    title: "سر وقت برو و بازی کن",
    text: "کد رهگیری همراهت است؛ بعد از بازی می‌توانی نظر و امتیاز بدهی.",
  },
];

// ویژگی‌های کلیدی فیکسه با آیکون‌های رسمی برند
const FEATURES = [
  {
    icon: "/brand/icon-globe.png",
    alt: "",
    title: "کشف و مقایسه",
    text: "باشگاه‌های تأییدشده‌ی سراسر ایران، قیمت لحظه‌ای و نظرات واقعی بازیکنان.",
  },
  {
    icon: "/brand/icon-play.png",
    alt: "",
    title: "بازی و تورنمنت",
    text: "به بازی‌های باز بپیوند، هم‌تیمی پیدا کن و در تورنمنت‌ها شرکت کن.",
  },
  {
    icon: "/brand/icon-user.png",
    alt: "",
    title: "پروفایل و آمار",
    text: "سطح بازی، امتیاز منصف‌بازی و آمار برد و باخت همیشه همراه توست.",
  },
];

export default async function HomePage() {
  const [home, slides] = await Promise.all([
    fetchPublic<HomeData>("home?count=8", 120).catch(() => null),
    fetchPublic<HomeSlide[]>("home/slides", 120).catch(() => null),
  ]);

  // اسلایدهای صفحه‌ی اصلی که ادمین از پنل مدیریت می‌سازد
  const sliderImages: SliderImage[] = (slides ?? [])
    .map((slide) => ({
      src: resolveMediaUrl(slide.imageUrl) ?? "",
      alt: slide.title,
      href: slide.linkUrl ?? undefined,
      caption: slide.title,
    }))
    .filter((image) => image.src !== "");

  return (
    <div className="stack-xl">
      <section className="hero hero-bg">
        <div className="container hero-inner">
          <p className="eyebrow">رزرو زمین پدل</p>
          <h1>زمین مناسب را پیدا کن، هم‌بازی پیدا کن، در چند کلیک رزرو کن</h1>
          <p className="lead">
            باشگاه‌های تأییدشده را مقایسه کن، ساعت‌های خالی هر روز را ببین و همان لحظه رزرو و پرداخت کن.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary btn-lg" href="/clubs">
              رزرو زمین پدل
            </Link>
            <Link className="btn btn-ghost-light btn-lg" href="/matches">
              بازی‌های باز امشب
            </Link>
          </div>
          <ul className="trust-row" aria-label="چرا فیکسه">
            {TRUST_POINTS.map((point) => (
              <li key={point}>✓ {point}</li>
            ))}
          </ul>
        </div>
      </section>

      <div className="container stack-xl">
        <section aria-labelledby="features-heading">
          <h2 id="features-heading" className="sr-only">ویژگی‌های فیکسه</h2>
          <ul className="feature-icons-grid">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="panel feature-icon-item">
                <span className="feature-icon-tile">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={feature.icon} alt={feature.alt} loading="lazy" />
                </span>
                <div>
                  <h3>{feature.title}</h3>
                  <p className="muted">{feature.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <ServicesHub id="home-services" heading="خدمات فیکسه" items={PUBLIC_SERVICES} />

        <section className="how-steps" aria-labelledby="how-heading">
          <h2 id="how-heading">رزرو زمین چقدر ساده است؟</h2>
          <ol className="how-steps-grid">
            {HOW_IT_WORKS.map((item) => (
              <li key={item.step} className="how-step panel">
                <span className="how-step-num" aria-hidden="true">{item.step}</span>
                <h3 className="h4">{item.title}</h3>
                <p className="muted">{item.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="promo-card" aria-labelledby="promo-heading">
          <div>
            <h2 id="promo-heading">هم‌بازی داری؟ جای خالی بازی‌های باز را ببین</h2>
            <p className="muted">
              بازی‌های باز دیگران را ببین، با سهم خودت بپیوند و هزینه را تقسیم کنید. سریع‌ترین راه برای بازی کردن همین امشب.
            </p>
          </div>
          <Link className="btn btn-primary" href="/matches">دیدن بازی‌های باز</Link>
        </section>

        <section className="banner-card" aria-labelledby="cta-banner-heading">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="banner-card-img" src="/banners/sunset.webp" alt="دو بازیکن پدل بعد از بازی در غروب آفتاب دست می‌دهند" loading="lazy" />
          <span className="banner-card-shade" aria-hidden="true" />
          <div className="banner-card-content">
            <p className="eyebrow">بهترین باشگاه‌های پدل ایران، یکجا</p>
            <h2 id="cta-banner-heading">زمین را همین حالا رزرو کن</h2>
            <p>سانس‌های خالی را ببین، آنلاین پرداخت کن و خیالت راحت باشد که زمین منتظر توست.</p>
            <Link className="btn btn-primary btn-lg" href="/clubs">رزرو زمین</Link>
          </div>
        </section>

        <section className="banner-card" aria-labelledby="brand-banner-heading">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="banner-card-img" src="/banners/fixse.webp" alt="راکت پدل و توپ نئونی فیکسه" loading="lazy" />
          <span className="banner-card-shade" aria-hidden="true" />
          <div className="banner-card-content">
            <p className="eyebrow">فیکسه</p>
            <h2 id="brand-banner-heading">قوانین بازی رو ما فیکس می‌کنیم</h2>
            <p>از رزرو زمین تا تقسیم دنگ و پیدا کردن هم‌تیمی؛ همه‌چیز یکجا و بی‌دردسر.</p>
            <Link className="btn btn-primary btn-lg" href="/tournaments">تورنمنت‌های پدل</Link>
          </div>
        </section>

        {sliderImages.length > 0 ? (
          <section className="home-slider" aria-label="اسلایدر صفحه اصلی">
            <ImageSlider images={sliderImages} label="اسلایدر صفحه اصلی" ratio="16 / 6" />
          </section>
        ) : null}

        {home === null ? (
          <div className="stack-sm">
            <Notice tone="error">اطلاعات صفحه اصلی در دسترس نیست. کمی بعد دوباره تلاش کنید.</Notice>
            <div>
              <Link className="btn btn-ghost" href="/">
                تلاش دوباره
              </Link>
            </div>
          </div>
        ) : null}

        {home && home.clubs.length > 0 ? (
          <section className="section" aria-labelledby="clubs-heading">
            <div className="section-head">
              <h2 id="clubs-heading">باشگاه‌های پیشنهادی</h2>
              <Link href="/clubs">همه باشگاه‌ها</Link>
            </div>
            <ul className="grid-cards">
              {home.clubs.map((club) => (
                <li key={club.id}>
                  <ClubCard club={club} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {home && home.courts.length > 0 ? (
          <section className="section" aria-labelledby="courts-heading">
            <div className="section-head">
              <h2 id="courts-heading">زمین‌های پیشنهادی</h2>
            </div>
            <ul className="grid-cards">
              {home.courts.map((court) => (
                <li key={court.id}>
                  <CourtCard court={court} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
