"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { scrollToTop } from "@/lib/scroll";
import { BrandMark, Icon } from "./icons";
import { PRIMARY_NAV, SERVICES_NAV, type IconName } from "./nav-config";

type FooterLink = { href: string; label: string; icon: IconName };

const QUICK_LINKS: FooterLink[] = PRIMARY_NAV.map(({ href, label, icon }) => ({ href, label, icon }));

const serviceByHref = new Map(SERVICES_NAV.map((item) => [item.href, item]));
const SERVICE_LINKS: FooterLink[] = [
  "/dashboard",
  "/bookings",
  "/wallet",
  "/marketplace",
  "/panel",
]
  .map((href) => serviceByHref.get(href))
  .filter((item): item is NonNullable<typeof item> => Boolean(item))
  .map(({ href, label, icon }) => ({ href, label, icon }));

const HELP_LINKS: FooterLink[] = [
  { href: "/support", label: "پشتیبانی و بازخورد", icon: "help" },
  { href: "/notifications", label: "اعلان‌ها", icon: "bell" },
  { href: "/friends", label: "دوستان", icon: "users" },
  { href: "/orders", label: "سفارش‌ها", icon: "bag" },
];

const GROUPS: Array<{ id: string; title: string; links: FooterLink[] }> = [
  { id: "fx-footer-quick", title: "دسترسی سریع", links: QUICK_LINKS },
  { id: "fx-footer-services", title: "خدمات من", links: SERVICE_LINKS },
  { id: "fx-footer-help", title: "راهنما و پشتیبانی", links: HELP_LINKS },
];

function delay(ms: number): CSSProperties {
  return { "--fx-delay": `${ms}ms` } as CSSProperties;
}

function ForwardArrow({ className }: { className: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </svg>
  );
}

export function SiteFooter() {
  const footerRef = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined") {
      setRevealed(true);
      return;
    }
    const scrollRoot = footer.closest(".shell-main");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      {
        root: scrollRoot instanceof HTMLElement ? scrollRoot : null,
        rootMargin: "0px 0px -6% 0px",
        threshold: 0.04,
      },
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  function handleBackToTop() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollToTop(reduced ? "auto" : "smooth");
  }

  return (
    <footer
      ref={footerRef}
      id="site-footer"
      className={`fx-footer${revealed ? " is-revealed" : ""}`}
      aria-label="پابرگ فیکسه"
    >
      <span className="fx-footer-glow" aria-hidden="true" />
      <span className="fx-footer-court" aria-hidden="true" />

      <div className="fx-footer-inner">
        <div className="fx-footer-main">
          <div className="fx-footer-brand" data-reveal style={delay(0)}>
            <Link href="/" className="fx-footer-logo" aria-label="فیکسه — صفحه اصلی">
              <BrandMark />
              <span className="fx-footer-logo-text">
                <span className="fx-footer-logo-name">فیکسه</span>
                <span className="fx-footer-logo-sub">رزرو هوشمند زمین‌های پدل</span>
              </span>
            </Link>

            <p className="fx-footer-pitch">
              پلتفرم تخصصی پدل برای پیداکردن زمین، هم‌بازی و مربی؛ رزرو آنلاین در چند کلیک.
            </p>

            <Link href="/support" className="fx-footer-cta">
              <span className="fx-footer-cta-icon">
                <Icon name="headset" size={22} />
              </span>
              <span className="fx-footer-cta-text">
                <strong>نیاز به کمک داری؟</strong>
                <span>پشتیبانی و ثبت بازخورد فیکسه</span>
              </span>
              <ForwardArrow className="fx-footer-arrow" />
            </Link>
          </div>

          <div className="fx-footer-links">
            {GROUPS.map((group, index) => (
              <nav
                key={group.id}
                className="fx-footer-group"
                aria-labelledby={group.id}
                data-reveal
                style={delay(70 + index * 70)}
              >
                <h3 id={group.id} className="fx-footer-heading">
                  {group.title}
                </h3>
                <ul className="fx-footer-list">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="fx-footer-link">
                        <span className="fx-footer-link-icon">
                          <Icon name={link.icon} size={18} />
                        </span>
                        <span className="fx-footer-link-label">{link.label}</span>
                        <ForwardArrow className="fx-footer-arrow fx-footer-link-arrow" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="fx-footer-bottom" data-reveal style={delay(280)}>
          <p className="fx-footer-copy">© فیکسه — رزرو هوشمند زمین‌های پدل</p>
          <button type="button" className="fx-footer-top" onClick={handleBackToTop}>
            <span>بازگشت به بالا</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M12 19V5" />
              <path d="m5 12 7-7 7 7" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
