"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import {
  FALLBACK_FOOTER,
  footerContact,
  footerCopyright,
  footerColumns,
  footerDescription,
  footerPillars,
  footerSeoLinks,
  footerSocials,
  type FooterData,
} from "@/lib/footer";
import { resolveMediaUrl } from "@/lib/format";
import { dateKeyToJalali, tehranDateKey, toPersianDigits } from "@/lib/jalali";
import { scrollToTop } from "@/lib/scroll";
import { BrandMark } from "./icons";
import "./footer-cms.css";

const VISIBLE_SEO_LIMIT = 4;

function ExternalLink({
  href,
  children,
  external,
  className,
  ...rest
}: {
  href: string;
  children: React.ReactNode;
  external: boolean;
  className?: string;
  [key: string]: unknown;
}) {
  if (external) {
    return (
      <a href={href} className={className} target="_blank" rel="noopener noreferrer" {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  );
}

function SocialGlyph({ item }: { item: { label: string; iconUrl: string } }) {
  const src = resolveMediaUrl(item.iconUrl);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" width={20} height={20} className="fxc-social-img" />
    );
  }
  return (
    <span className="fxc-social-glyph" aria-hidden="true">
      {item.label.trim().slice(0, 1) || "•"}
    </span>
  );
}

function ContactRow({ icon, label, href }: { icon: string; label: string; href?: string }) {
  return (
    <li className="fxc-contact-item">
      <span className="fxc-contact-icon" aria-hidden="true">
        {icon}
      </span>
      {href ? (
        <a href={href} className="fxc-contact-link" dir="ltr">
          {label}
        </a>
      ) : (
        <span className="fxc-contact-text">{label}</span>
      )}
    </li>
  );
}

export function FooterCms({ isSignedIn: _isSignedIn = false, currentRole: _currentRole }: { isSignedIn?: boolean; currentRole?: string | null }) {
  const { data } = useSWR<FooterData>(proxyPath("footer"), apiFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const [year, setYear] = useState("۱۴۰۵");
  const [expandedSeo, setExpandedSeo] = useState(false);

  useEffect(() => {
    const jalali = dateKeyToJalali(tehranDateKey());
    if (jalali) setYear(toPersianDigits(jalali.jy));
  }, []);

  const source: FooterData = data && typeof data === "object" ? data : FALLBACK_FOOTER;
  const settings = source.settings ?? {};
  const pillars = footerPillars(source);
  const columns = footerColumns(source);
  const socials = footerSocials(source);
  const seoLinks = footerSeoLinks(source);
  const contact = footerContact(settings);
  const description = footerDescription(settings);
  const copyright = footerCopyright(settings);
  const visibleSeo = expandedSeo ? seoLinks : seoLinks.slice(0, VISIBLE_SEO_LIMIT);
  const hasMoreSeo = seoLinks.length > VISIBLE_SEO_LIMIT;

  function handleBackToTop() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollToTop(reduced ? "auto" : "smooth");
  }

  return (
    <footer id="site-footer" className="fx-footer fxc-footer" aria-label="پابرگ فیکسه">
      <div className="fxc-inner">
        <div className="fxc-top">
          <div className="fxc-brand">
            <Link href="/" className="fxc-logo">
              <BrandMark />
              <span className="fxc-logo-name">فیکسه</span>
            </Link>
            <p className="fxc-pitch">{description || "رزرو آنلاین زمین‌های ورزشی"}</p>

            {pillars.length > 0 ? (
              <ul className="fxc-pillars" aria-label="ویژگی‌های فیکسه">
                {pillars.map((pillar) => (
                  <li key={pillar.key} className="fxc-pillar">
                    {pillar.iconUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolveMediaUrl(pillar.iconUrl) ?? undefined}
                        alt=""
                        width={28}
                        height={28}
                        className="fxc-pillar-icon"
                      />
                    ) : null}
                    <span className="fxc-pillar-text">
                      <strong>{pillar.title}</strong>
                      {pillar.description ? <span>{pillar.description}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            {socials.length > 0 ? (
              <div className="fxc-socials" aria-label="شبکه‌های اجتماعی فیکسه">
                {socials.map((social) => (
                  <a
                    key={social.key}
                    href={social.href}
                    target={social.openInNewTab ? "_blank" : undefined}
                    rel={social.openInNewTab ? "noopener noreferrer" : undefined}
                    className="fxc-social"
                    aria-label={social.label}
                    title={social.label}
                  >
                    <SocialGlyph item={social} />
                    <span className="fxc-social-label">{social.label}</span>
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          <div className="fxc-columns">
            {columns.map((column) => (
              <nav key={column.key} className="fxc-col" aria-label={column.title}>
                <h2 className="fxc-heading">{column.title}</h2>
                <ul className="fxc-link-list">
                  {column.links.map((link) => (
                    <li key={link.key}>
                      <ExternalLink href={link.href} external={link.external} className="fxc-link">
                        {link.label}
                      </ExternalLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}

            {contact.phone || contact.email || contact.address ? (
              <div className="fxc-col fxc-contact">
                <h2 className="fxc-heading">تماس با فیکسه</h2>
                <ul className="fxc-contact-list">
                  {contact.phone ? (
                    <ContactRow icon="☎" label={contact.phone} href={`tel:${contact.phone.replace(/\s+/g, "")}`} />
                  ) : null}
                  {contact.email ? (
                    <ContactRow icon="✉" label={contact.email} href={`mailto:${contact.email}`} />
                  ) : null}
                  {contact.address ? <ContactRow icon="⌖" label={contact.address} /> : null}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        {seoLinks.length > 0 ? (
          <div className="fxc-seo">
            <h2 className="fxc-seo-heading">دسترسی سریع</h2>
            <ul className="fxc-seo-list">
              {visibleSeo.map((link) => (
                <li key={link.key}>
                  <ExternalLink href={link.href} external={link.external} className="fxc-seo-link">
                    {link.label}
                  </ExternalLink>
                </li>
              ))}
            </ul>
            {hasMoreSeo ? (
              <button
                type="button"
                className="fxc-seo-toggle"
                aria-expanded={expandedSeo}
                onClick={() => setExpandedSeo((value) => !value)}
              >
                {expandedSeo ? "کمتر" : "بیشتر"}
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="fxc-bottom">
          <p className="fxc-copy">
            {copyright
              ? copyright.replace(/\{year\}/gi, year)
              : `© ${year} فیکسه — رزرو آنلاین زمین‌های ورزشی`}
          </p>
          <button type="button" className="fxc-top-btn" onClick={handleBackToTop} aria-label="بازگشت به بالای صفحه">
            <span>بازگشت به بالا</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5" />
              <path d="m5 12 7-7 7 7" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
