"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { formatCount, formatPrice, formatRating, resolveMediaUrl } from "@/lib/format";
import { formatMatchDate, type OpenMatch } from "@/lib/matches";
import type { FeaturedCourt } from "@/lib/types";

function Rail<T>({ id, title, items, empty, render, href, animateItems = false }: { id: string; title: string; href: string; items: T[]; empty: string; render: (item: T, index: number) => React.ReactNode; animateItems?: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    if (!animateItems) return;

    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      setHasEntered(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setHasEntered(true);
        observer.disconnect();
      }
    }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" });

    observer.observe(section);
    return () => observer.disconnect();
  }, [animateItems]);

  return <section ref={sectionRef} className={`fx-discovery-rail${animateItems ? ` fx-courts-rail${hasEntered ? " is-entered" : ""}` : ""}`} aria-labelledby={`${id}-title`}>
    <div className="fx-rail-head"><h2 id={`${id}-title`} className="fx-section-title">{title}</h2><Link className="rf-all" href={href}>همه</Link></div>
    {items.length ? <div ref={ref} className="fx-rail-track" role="region" aria-label={title} tabIndex={0}>{items.map((item, i) => <div className="fx-rail-item" key={`${id}-${i}`} style={(animateItems ? { "--fx-rail-index": i } : undefined) as CSSProperties | undefined}>{render(item, i)}</div>)}</div> : <p className="fx-rail-empty">{empty}</p>}
  </section>;
}

export function FeaturedCourtsRail({ courts }: { courts: FeaturedCourt[] }) {
  return <Rail id="courts" title="زمین‌های موجود" href="/clubs" items={courts} empty="فعلاً زمینی برای نمایش وجود ندارد." animateItems
    render={(court) => {
      const imageUrl = resolveMediaUrl(court.imageUrl);
      return <Link className="fx-court-rail-card" href={`/courts/${court.id}`}>
        <div className="fx-court-rail-media">{imageUrl ? <Image src={imageUrl} alt="" fill sizes="(max-width: 640px) 82vw, 320px" /> : <div className="fx-court-rail-fallback">PADEL</div>}{court.isFeatured && <span className="fx-rail-featured">منتخب فیکسه</span>}</div>
        <div className="fx-rail-card-body"><div className="fx-rail-card-title-row"><h3>{court.name}</h3><span className="fx-rail-rating">★ {formatRating(court.averageRating)}</span></div><p className="fx-rail-card-meta">{court.clubName} · {court.cityName}</p><div className="fx-rail-card-footer"><strong>{formatPrice(court.hourlyRate)} <small>/ ساعت</small></strong><span>مشاهده زمین ←</span></div></div>
      </Link>;
    }} />;
}

export function OpenGamesRail({ matches, isLoading, hasError }: { matches: OpenMatch[]; isLoading: boolean; hasError: boolean }) {
  return <Rail id="open-games" title="بازی‌هایی که یار می‌خواهند" href="/matches" items={matches} empty={isLoading ? "در حال دریافت بازی‌های باز…" : hasError ? "بازی‌های باز در حال حاضر در دسترس نیستند." : "فعلاً بازی عمومی برای پیوستن ثبت نشده است."}
    render={(match) => <article className="rf-game">
      <h3>{formatMatchDate(match.startAt)}</h3>
      <p>{[match.clubName, match.cityName].filter(Boolean).join(" · ") || match.title}</p>
      <div className="rf-game-row">
        <div className="rf-players" aria-label={`${formatCount(match.freeSpots)} جای خالی`}>
          {Array.from({ length: Math.min(match.acceptedCount, 4) }, (_, i) => <span key={`p${i}`}>{i === 0 ? match.creatorName.charAt(0) : "✓"}</span>)}
          {Array.from({ length: Math.min(match.freeSpots, 4) }, (_, i) => <span key={`f${i}`} className="is-free">+</span>)}
        </div>
        {match.pricePerPlayer !== null && <small>سهم تو <b>{formatPrice(match.pricePerPlayer)}</b></small>}
      </div>
      <Link className="btn rf-join" href={`/matches/${match.id}`}>پیوستن · {formatCount(match.freeSpots)} جا مانده</Link>
    </article>} />;
}
