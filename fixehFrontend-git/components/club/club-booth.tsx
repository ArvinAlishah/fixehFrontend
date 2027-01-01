"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { RatingBadge } from "@/components/reviews/rating-summary";
import { ReviewsSection } from "@/components/reviews/reviews-section";
import { addCartItem } from "@/lib/cart";
import {
  normalizeBatchAvailability,
  type BatchAvailabilityRow,
} from "@/lib/court-api";
import { readApiError } from "@/lib/errors";
import { proxyPath } from "@/lib/fetcher";
import {
  buildMapUrl,
  formatCount,
  formatDateTime,
  formatPrice,
  parseApiDateTime,
  resolveMediaUrl,
} from "@/lib/format";
import { formatJalaliDate, toPersianDigits } from "@/lib/jalali";
import type { ReviewListResult, ReviewSummary } from "@/lib/reviews";
import { PRODUCT_CATEGORY_LABELS, type Product } from "@/lib/store";
import type { ClubStorefront, StorefrontCourt } from "@/lib/storefront";
import { ClubGallery } from "./club-gallery";
import "./club-booth.css";

type TabKey = "shop" | "courts" | "events" | "about" | "reviews";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "courts", label: "زمین‌ها و رزرو" },
  { key: "shop", label: "غرفه و فروشگاه" },
  { key: "events", label: "تورنمنت‌ها و بازی‌ها" },
  { key: "about", label: "درباره و امکانات" },
  { key: "reviews", label: "نظرات و امتیازها" },
];

type ClubBoothProps = {
  storefront: ClubStorefront;
  date: string;
  initialSummary: ReviewSummary;
  initialReviews: ReviewListResult;
};

function ProductCard({
  product,
  clubId,
  clubName,
  onAdded,
}: {
  product: Product;
  clubId: number;
  clubName: string;
  onAdded: (id: number) => void;
}) {
  const image = resolveMediaUrl(product.imageUrl);
  const inStock = product.stockQuantity > 0;
  const category = PRODUCT_CATEGORY_LABELS[product.category] ?? "سایر";

  function handleAdd() {
    addCartItem({
      kind: "product",
      title: product.name,
      productId: product.id,
      productName: product.name,
      description: product.description,
      clubId: product.clubId ?? clubId,
      clubName,
      quantity: 1,
      unitPrice: product.price,
      stockQuantity: product.stockQuantity,
      imageUrl: image,
    });
    onAdded(product.id);
  }

  return (
    <article className="fcb-product">
      <div className="fcb-product-media">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={product.name} loading="lazy" />
        ) : (
          <span className="fcb-product-placeholder" aria-hidden="true">
            {product.name.charAt(0)}
          </span>
        )}
        <span className="fcb-product-cat">{category}</span>
      </div>
      <div className="fcb-product-body">
        <h3 className="fcb-product-name">{product.name}</h3>
        {product.description ? <p className="fcb-product-desc">{product.description}</p> : null}
        <div className="fcb-product-foot">
          <span className="fcb-product-price">{formatPrice(product.price)}</span>
          <button type="button" className="fcb-add-btn" disabled={!inStock} onClick={handleAdd}>
            {inStock ? "+ افزودن به سبد" : "ناموجود"}
          </button>
        </div>
      </div>
    </article>
  );
}

function CourtCard({
  court,
  date,
  freeCount,
}: {
  court: StorefrontCourt;
  date: string;
  freeCount: number | undefined;
}) {
  const image = resolveMediaUrl(court.imageUrl);
  const query = `date=${encodeURIComponent(date)}`;
  return (
    <li className="fcb-court">
      <div className="fcb-court-media">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={court.name} loading="lazy" />
        ) : (
          <span className="fcb-product-placeholder" aria-hidden="true">
            {court.name.charAt(0)}
          </span>
        )}
      </div>
      <div className="fcb-court-body">
        <div className="fcb-court-head">
          <h3 className="fcb-court-name">{court.name}</h3>
          {freeCount !== undefined ? (
            <span className={`fcb-court-slots${freeCount > 0 ? " has-slots" : ""}`}>
              {freeCount > 0
                ? `${formatCount(freeCount)} ساعت آزاد`
                : "ساعت آزاد ندارد"}
            </span>
          ) : (
            <span className="fcb-court-slots">در حال بررسی ساعت‌ها…</span>
          )}
        </div>
        <div className="fcb-court-meta">
          {court.sportName ? <span>{court.sportName}</span> : null}
          {typeof court.isIndoor === "boolean" ? <span>{court.isIndoor ? "سرپوشیده" : "روباز"}</span> : null}
          <span className="fcb-court-price">{formatPrice(court.hourlyRate)} / ساعت</span>
        </div>
        {court.features.length > 0 ? (
          <ul className="fcb-chips" aria-label="امکانات">
            {court.features.slice(0, 5).map((feature) => (
              <li key={feature} className="fcb-chip">
                {feature}
              </li>
            ))}
          </ul>
        ) : null}
        <Link href={`/courts/${court.id}?${query}`} className={`fcb-court-link${freeCount === 0 ? " is-secondary" : ""}`}>
          مشاهده و رزرو زمین ←
        </Link>
      </div>
    </li>
  );
}

export function ClubBooth({ storefront, date, initialSummary, initialReviews }: ClubBoothProps) {
  const { club, courts, tournaments, openMatches, products } = storefront;
  const [activeTab, setActiveTab] = useState<TabKey>("courts");
  const [query, setQuery] = useState("");
  const [descOpen, setDescOpen] = useState(false);
  const [category, setCategory] = useState<number | "all">("all");
  const [addedProductId, setAddedProductId] = useState<number | null>(null);
  const [availability, setAvailability] = useState<BatchAvailabilityRow[]>([]);

  const courtIds = useMemo(() => courts.map((court) => court.id), [courts]);

  useEffect(() => {
    if (courtIds.length === 0) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(proxyPath("courts/availability/batch"), {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ courtIds, date }),
          signal: controller.signal,
        });
        if (!response.ok) throw await readApiError(response);
        setAvailability(normalizeBatchAvailability(await response.json()));
      } catch {
        // ignore availability errors; cards show loading state fallback
      }
    })();
    return () => controller.abort();
  }, [courtIds, date]);

  const availabilityByCourt = useMemo(() => {
    const map = new Map<number, number>();
    for (const row of availability) map.set(row.courtId, row.availableSlotsCount);
    return map;
  }, [availability]);

  const categories = useMemo(() => {
    const seen = new Set<number>();
    for (const product of products) seen.add(product.category);
    return Array.from(seen).sort((a, b) => a - b);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return products.filter((product) => {
      if (category !== "all" && product.category !== category) return false;
      if (!needle) return true;
      return (
        product.name.toLowerCase().includes(needle) ||
        (product.description ?? "").toLowerCase().includes(needle)
      );
    });
  }, [products, query, category]);

  const images = [...club.images]
    .sort((a, b) => Number(b.isMain) - Number(a.isMain))
    .map((image) => resolveMediaUrl(image.imageUrl))
    .filter((src): src is string => Boolean(src));
  const directionsUrl = buildMapUrl(club.latitude, club.longitude);
  const tabsRef = useRef<HTMLElement>(null);

  function selectTab(key: TabKey) {
    setActiveTab(key);
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    tabsRef.current
      ?.querySelector(`#fcb-tab-${key}`)
      ?.scrollIntoView({ inline: "center", block: "nearest", behavior: smooth ? "smooth" : "auto" });
  }
  const ratingValue = initialSummary.reviewCount > 0 ? initialSummary.averageRating : club.ratingCount > 0 ? club.averageRating : null;
  const ratingCount = initialSummary.reviewCount > 0 ? initialSummary.reviewCount : club.ratingCount;

  function handleAdded(id: number) {
    setAddedProductId(id);
    window.setTimeout(() => {
      setAddedProductId((current) => (current === id ? null : current));
    }, 2500);
  }

  return (
    <div className="fcb">
      <header className="fcb-header">
        <div className="fcb-cover">
          {images.length > 0 ? (
            <ClubGallery images={images} name={club.name} variant="cover" />
          ) : (
            <div className="fcb-cover-placeholder" aria-hidden="true">{club.name.charAt(0)}</div>
          )}
        </div>
        <div className="fcb-identity">
          <div className="fcb-identity-main">
            <h1 className="fcb-title">{club.name}</h1>
            <div className="fcb-meta">
              {club.cityName ? <span>{club.cityName}</span> : null}
              {club.establishmentYear ? <span>از سال {toPersianDigits(club.establishmentYear)}</span> : null}
              <RatingBadge rating={ratingValue} count={ratingCount} />
            </div>
            {club.address ? <p className="fcb-address">{club.address}</p> : null}
            {club.tags.length > 0 ? (
              <ul className="fcb-chips" aria-label="برچسب‌ها">
                {club.tags.slice(0, 6).map((tag) => (
                  <li key={tag} className="fcb-chip">
                    {tag}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="fcb-header-actions">
            <div className="fcb-header-buttons">
              <button
                type="button"
                className="fcb-btn is-primary"
                onClick={() => {
                  selectTab("courts");
                  tabsRef.current?.scrollIntoView({ block: "start" });
                }}
              >
                رزرو زمین
              </button>
              {club.phoneNumber ? <a href={`tel:${club.phoneNumber}`} className="fcb-btn">تماس</a> : null}
              {directionsUrl ? (
                <a href={directionsUrl} className="fcb-btn" target="_blank" rel="noreferrer">مسیریابی</a>
              ) : null}
            </div>
            <span className="fcb-counts">
              {formatCount(courts.length)} زمین · {formatCount(products.length)} کالا
            </span>
          </div>
        </div>
      </header>

      <nav ref={tabsRef} className="fcb-tabs" role="tablist" aria-label="بخش‌های غرفه">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`fcb-tab-${tab.key}`}
            aria-selected={activeTab === tab.key}
            aria-controls={`fcb-panel-${tab.key}`}
            className={`fcb-tab${activeTab === tab.key ? " is-active" : ""}`}
            onClick={() => selectTab(tab.key)}
          >
            {tab.label}
            {tab.key === "shop" && products.length > 0 ? (
              <span className="fcb-tab-count">{toPersianDigits(products.length)}</span>
            ) : null}
          </button>
        ))}
      </nav>

      {activeTab === "shop" ? (
        <section id="fcb-panel-shop" role="tabpanel" aria-labelledby="fcb-tab-shop" className="fcb-panel">
          <div className="fcb-shop-tools">
            <label className="fcb-search">
              <span className="fcb-search-label">جستجو در غرفه</span>
              <input
                type="search"
                value={query}
                placeholder="نام کالا را بنویسید…"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="fcb-category-chips" role="group" aria-label="دسته‌بندی کالاها">
              <button
                type="button"
                className={`fcb-chip-btn${category === "all" ? " is-active" : ""}`}
                aria-pressed={category === "all"}
                onClick={() => setCategory("all")}
              >
                همه
              </button>
              {categories.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`fcb-chip-btn${category === value ? " is-active" : ""}`}
                  aria-pressed={category === value}
                  onClick={() => setCategory(value)}
                >
                  {PRODUCT_CATEGORY_LABELS[value] ?? "سایر"}
                </button>
              ))}
            </div>
          </div>

          {products.length === 0 ? (
            <p className="fcb-empty">هنوز کالایی در غرفه این باشگاه ثبت نشده است.</p>
          ) : filteredProducts.length === 0 ? (
            <p className="fcb-empty">کالایی با این جستجو پیدا نشد.</p>
          ) : (
            <div className="fcb-products">
              {filteredProducts.map((product) => (
                <div key={product.id} className="fcb-product-wrap">
                  <ProductCard
                    product={product}
                    clubId={club.id}
                    clubName={club.name}
                    onAdded={handleAdded}
                  />
                  {addedProductId === product.id ? (
                    <p className="fcb-added" role="status">
                      به سبد خرید اضافه شد ·{" "}
                      <Link href="/cart">مشاهده سبد ←</Link>
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "courts" ? (
        <section id="fcb-panel-courts" role="tabpanel" aria-labelledby="fcb-tab-courts" className="fcb-panel">
          <div className="fcb-panel-head">
            <h2 className="fcb-panel-title">زمین‌های باشگاه</h2>
            <p className="fcb-panel-sub">برای مشاهده ساعت‌های خالی و انتخاب زمان، وارد صفحه هر زمین شوید. ({formatJalaliDate(date)})</p>
          </div>
          {courts.length === 0 ? (
            <p className="fcb-empty">هنوز زمینی برای این باشگاه ثبت نشده است.</p>
          ) : (
            <ul className="fcb-courts">
              {courts.map((court) => (
                <CourtCard
                  key={court.id}
                  court={court}
                  date={date}
                  freeCount={availabilityByCourt.get(court.id)}
                />
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {activeTab === "events" ? (
        <section id="fcb-panel-events" role="tabpanel" aria-labelledby="fcb-tab-events" className="fcb-panel">
          <div className="fcb-panel-head">
            <h2 className="fcb-panel-title">تورنمنت‌ها و بازی‌های آزاد</h2>
          </div>
          {tournaments.length === 0 && openMatches.length === 0 ? (
            <p className="fcb-empty">هنوز تورنمنت یا بازی آزادی برای این باشگاه ثبت نشده است.</p>
          ) : (
            <>
              {tournaments.map((tournament) => {
                const left = Math.max(0, tournament.maxTeams - tournament.teamsCount);
                const filled = tournament.maxTeams > 0 ? Math.min(1, tournament.teamsCount / tournament.maxTeams) : 0;
                const registrationOpen = tournament.status === 2 && left > 0;
                const statusLabel = tournament.status === 4
                  ? "در حال برگزاری"
                  : tournament.status === 5
                    ? "پایان‌یافته"
                    : tournament.status === 3
                      ? "ثبت‌نام بسته"
                      : tournament.status === 2
                        ? left > 0 ? "ثبت‌نام باز" : "تکمیل ظرفیت"
                        : "جزئیات تورنمنت";
                const href = `/tournaments/${tournament.id}`;
                const banner = resolveMediaUrl(tournament.bannerUrl);
                return (
                  <article key={tournament.id} className="fcb-tour">
                    <Link href={href} className="fcb-tour-cover">
                      {banner ? <img className="fcb-tour-cover-image" src={banner} alt="" loading="lazy" /> : null}
                      <span className="fcb-tour-cover-content">
                        <span className="fcb-tour-badge">{statusLabel}</span>
                        <h3>{tournament.title}</h3>
                        <span>
                          {tournament.startDate ? formatJalaliDate(tournament.startDate.slice(0, 10)) : ""}
                          {tournament.endDate ? ` تا ${formatJalaliDate(tournament.endDate.slice(0, 10))}` : ""}
                        </span>
                      </span>
                    </Link>
                    <div className="fcb-tour-body">
                      <dl className="fcb-tour-stats">
                        <div><dt>تیم‌ها</dt><dd>{formatCount(tournament.teamsCount)} از {formatCount(tournament.maxTeams)}</dd></div>
                        <div><dt>ورودی هر تیم</dt><dd>{tournament.entryFee > 0 ? formatPrice(tournament.entryFee) : "رایگان"}</dd></div>
                        <div><dt>ظرفیت باقی‌مانده</dt><dd>{formatCount(left)} تیم</dd></div>
                      </dl>
                      <div className="fcb-progress" aria-hidden="true"><span style={{ width: `${filled * 100}%` }} /></div>
                      <div className="fcb-tour-actions">
                        {registrationOpen ? <Link href={href} className="fcb-btn is-primary">ثبت‌نام تیم ←</Link> : null}
                        <Link href={href} className="fcb-btn">مشاهده جزئیات</Link>
                      </div>
                    </div>
                  </article>
                );
              })}
              {openMatches.length > 0 ? (
                <div className="fcb-events-col">
                  <h3 className="fcb-subtitle">بازی‌های آزاد</h3>
                  <ul className="fcb-event-list">
                    {openMatches.map((match) => (
                      <li key={match.id} className="fcb-event-card">
                        <div>
                          <h4 className="fcb-event-title">{match.title}</h4>
                          <p className="fcb-event-meta">
                            {match.startAt ? formatDateTime(parseApiDateTime(match.startAt)) : "زمان نامشخص"}
                          </p>
                          <p className="fcb-event-meta">
                            {formatCount(match.freeSpots)} جای خالی از {formatCount(match.capacity)}
                            {match.pricePerPlayer ? ` · ${formatPrice(match.pricePerPlayer)}` : ""}
                          </p>
                        </div>
                        <Link href={`/matches/${match.id}`} className={`fcb-btn${match.freeSpots > 0 ? " is-primary" : ""}`}>
                          {match.freeSpots > 0 ? "پیوستن" : "تکمیل"}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      {activeTab === "about" ? (
        <section id="fcb-panel-about" role="tabpanel" aria-labelledby="fcb-tab-about" className="fcb-about">
          {images.length > 0 ? (
            <div className="fcb-card">
              <ClubGallery images={images} name={club.name} variant="mosaic" />
            </div>
          ) : null}

          <div className="fcb-card">
            <h2 className="fcb-panel-title">درباره {club.name}</h2>
            {club.description ? (
              <>
                <p className={`fcb-about-text${descOpen ? " is-open" : ""}`}>{club.description}</p>
                {club.description.length > 140 ? (
                  <button type="button" className="fcb-more" aria-expanded={descOpen} onClick={() => setDescOpen((open) => !open)}>
                    {descOpen ? "بستن متن" : "ادامه متن ←"}
                  </button>
                ) : null}
              </>
            ) : (
              <p className="fcb-empty">توضیحی برای این باشگاه ثبت نشده است.</p>
            )}
            <ul className="fcb-stats">
              <li><strong>{formatCount(courts.length)}</strong><span>زمین</span></li>
              {club.establishmentYear ? (
                <li><strong>{toPersianDigits(club.establishmentYear)}</strong><span>سال تأسیس</span></li>
              ) : null}
              {ratingValue ? (
                <li>
                  <strong>{toPersianDigits(ratingValue.toFixed(1)).replace(".", "٫")}</strong>
                  <span>امتیاز {formatCount(ratingCount)} نفر</span>
                </li>
              ) : null}
            </ul>
          </div>

          {club.tags.length > 0 ? (
            <div className="fcb-card">
              <h2 className="fcb-panel-title">امکانات</h2>
              <ul className="fcb-amenities">
                {club.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {club.address || club.phoneNumber || directionsUrl ? (
            <div className="fcb-card fcb-contact">
              {club.latitude != null && club.longitude != null ? (
                <div className="fcb-map">
                  <iframe
                    title={`موقعیت ${club.name} روی نقشه`}
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${club.longitude - 0.006},${club.latitude - 0.003},${club.longitude + 0.006},${club.latitude + 0.003}&layer=mapnik&marker=${club.latitude},${club.longitude}`}
                  />
                </div>
              ) : null}
              <div className="fcb-contact-info">
                <h2 className="fcb-panel-title">آدرس و تماس</h2>
                {club.address || directionsUrl ? (
                  <div className="fcb-contact-row">
                    <div>
                      <span>نشانی</span>
                      <p>{club.address ?? club.cityName}</p>
                    </div>
                    {directionsUrl ? (
                      <a href={directionsUrl} className="fcb-btn is-primary" target="_blank" rel="noreferrer">مسیریابی</a>
                    ) : null}
                  </div>
                ) : null}
                {club.phoneNumber ? (
                  <div className="fcb-contact-row">
                    <div>
                      <span>تلفن</span>
                      <p dir="ltr">{toPersianDigits(club.phoneNumber)}</p>
                    </div>
                    <a href={`tel:${club.phoneNumber}`} className="fcb-btn">تماس</a>
                  </div>
                ) : null}
                {club.ownerBusinessName ? <p className="fcb-manager">مدیریت: {club.ownerBusinessName}</p> : null}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {activeTab === "reviews" ? (
        <section id="fcb-panel-reviews" role="tabpanel" aria-labelledby="fcb-tab-reviews" className="fcb-panel">
          <ReviewsSection
            targetType="Club"
            targetId={club.id}
            targetName={club.name}
            initialSummary={initialSummary}
            initialList={initialReviews}
          />
        </section>
      ) : null}
    </div>
  );
}
