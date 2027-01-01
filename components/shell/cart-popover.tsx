"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { AnchoredPopover } from "@/components/ui/anchored-popover";
import { ShoppingCartIcon } from "@/components/home/fixeh-home-icons";
import {
  cartPreviewKey,
  fetchCartPreview,
  useCart,
  type CartItem,
  type CartPreview,
  type CartPreviewItem,
} from "@/lib/cart";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatDay, formatDayTile, formatPrice, formatTime, parseApiDateTime, resolveMediaUrl } from "@/lib/format";
import { toPersianDigits } from "@/lib/jalali";
import { Icon } from "./icons";
import "./header-popovers.css";

const POPOVER_ID = "site-cart-popover";
const PREVIEW_LIMIT = 4;

type CartPopoverProps = {
  isSignedIn: boolean;
  count: number;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
};

type CartRow = {
  key: string;
  title: string;
  thumbnailUrl: string | null;
  icon: "court" | "bag";
  meta: string[];
  price: number;
};

function formatSlotMeta(startTime: string | null, endTime: string | null): string {
  if (!startTime) return "";
  const start = parseApiDateTime(startTime);
  if (!Number.isFinite(start.getTime())) return "";
  const end = endTime ? parseApiDateTime(endTime) : null;
  const time = end && Number.isFinite(end.getTime()) ? `${formatTime(start)} تا ${formatTime(end)}` : formatTime(start);
  return `${formatDay(start)} · ${time}`;
}

function previewRow(item: CartPreviewItem): CartRow {
  const isSlot = item.kind === "Slot";
  const meta: string[] = [];
  const clubName = item.clubName?.trim() || "";
  if (isSlot) {
    if (clubName) meta.push(clubName);
    const slot = formatSlotMeta(item.startTime, item.endTime);
    if (slot) meta.push(slot);
  } else {
    meta.push(`تعداد: ${toPersianDigits(item.quantity)}`);
  }
  return {
    key: `${item.kind}:${item.id}`,
    title: item.title.trim() || clubName || (isSlot ? "رزرو زمین" : "محصول فروشگاه"),
    thumbnailUrl: item.thumbnailUrl,
    icon: isSlot ? "court" : "bag",
    meta,
    price: item.totalPrice,
  };
}

function localRow(item: CartItem): CartRow {
  const isCourt = item.kind === "court";
  const meta: string[] = [];
  if (isCourt) {
    const tile = formatDayTile(item.date);
    const day = [tile.weekday, `${tile.day} ${tile.month}`].filter(Boolean).join("، ");
    const time = item.timeLabel || `${item.startTime}–${item.endTime}`;
    meta.push([day, time].filter(Boolean).join(" · "));
  } else {
    meta.push(`تعداد: ${toPersianDigits(item.quantity)}`);
  }
  return {
    key: `${item.kind}:${item.key}`,
    title: item.title,
    thumbnailUrl: item.imageUrl ?? null,
    icon: isCourt ? "court" : "bag",
    meta: meta.filter(Boolean),
    price: item.unitPrice * item.quantity,
  };
}

function CartSkeleton() {
  return (
    <div className="hp-skel" role="status" aria-label="در حال بارگذاری سبد خرید">
      {[0, 1, 2].map((row) => (
        <div className="hp-skel-row" key={row}>
          <span className="hp-skel-circle" aria-hidden="true" />
          <span className="hp-skel-lines" aria-hidden="true">
            <span />
            <span />
          </span>
        </div>
      ))}
    </div>
  );
}

export function CartPopover({ isSignedIn, count, open, onToggle, onClose }: CartPopoverProps) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [failedImages, setFailedImages] = useState<ReadonlySet<string>>(new Set());
  const localCart = useCart();
  const preview = useSWR<CartPreview>(
    isSignedIn ? cartPreviewKey : null,
    fetchCartPreview,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  useEffect(() => {
    if (open && isSignedIn) void preview.mutate();
  }, [open, isSignedIn]);

  const localCount = localCart.items.reduce((sum, item) => sum + item.quantity, 0);
  const rows = isSignedIn
    ? (preview.data?.items ?? []).slice(0, PREVIEW_LIMIT).map(previewRow)
    : localCart.items.slice(0, PREVIEW_LIMIT).map(localRow);
  const subtotal = isSignedIn ? (preview.data?.subtotalAmount ?? 0) : localCart.subtotal;
  const totalCount = isSignedIn ? (preview.data?.itemCount ?? count) : localCount;
  const badgeLabel = totalCount > 99 ? `${toPersianDigits(99)}+` : toPersianDigits(totalCount);
  const loading = isSignedIn && preview.isLoading && !preview.data;
  const failed = isSignedIn && Boolean(preview.error) && !preview.data;

  function markImageFailed(key: string) {
    setFailedImages((previous) => {
      if (previous.has(key)) return previous;
      const next = new Set(previous);
      next.add(key);
      return next;
    });
  }

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className="fxh-icon-btn fxh-cart-btn fxh-pop-trigger"
        aria-label={totalCount > 0 ? `سبد خرید، ${toPersianDigits(totalCount)} مورد` : "سبد خرید"}
        title="سبد خرید"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={POPOVER_ID}
        onClick={onToggle}
      >
        <ShoppingCartIcon size={18} />
        {totalCount > 0 ? (
          <span className="fxh-cart-badge" aria-hidden="true">
            {badgeLabel}
          </span>
        ) : null}
      </button>

      <AnchoredPopover id={POPOVER_ID} open={open} onClose={onClose} anchorRef={anchorRef} label="سبد خرید" className="hp-cart">
        <div className="hp">
          <div className="hp-head">
            <h2 className="hp-title">سبد خرید</h2>
            {!loading && !failed && totalCount > 0 ? (
              <span className="hp-count">{formatCount(totalCount)} مورد</span>
            ) : null}
          </div>

          {loading ? (
            <div className="hp-scroll">
              <CartSkeleton />
            </div>
          ) : failed ? (
            <div className="hp-scroll">
              <div className="hp-state" role="alert">
                <p className="hp-empty-title">دریافت سبد خرید ممکن نشد</p>
                <p>{errorMessage(preview.error)}</p>
                <button type="button" className="hp-retry" onClick={() => void preview.mutate()}>
                  تلاش دوباره
                </button>
              </div>
            </div>
          ) : rows.length === 0 ? (
            <div className="hp-scroll">
              <div className="hp-empty">
                <span className="hp-empty-icon" aria-hidden="true">
                  <Icon name="cart" size={20} />
                </span>
                <p className="hp-empty-title">سبد خرید شما خالی است</p>
                <p>زمین یا محصولی انتخاب کنید تا خلاصه سفارش را اینجا ببینید.</p>
                <Link href="/clubs" className="hp-footer-link hp-empty-action" onClick={onClose}>
                  مشاهده زمین‌ها
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="hp-scroll">
                <ul className="hp-list">
                  {rows.map((row) => {
                    const src = row.thumbnailUrl ? resolveMediaUrl(row.thumbnailUrl) : null;
                    const showImage = Boolean(src) && !failedImages.has(row.key);
                    return (
                      <li key={row.key}>
                        <Link href="/cart" className="hp-item" onClick={onClose}>
                          {showImage && src ? (
                            <span className="hp-thumb">
                              <img src={src} alt="" loading="lazy" decoding="async" onError={() => markImageFailed(row.key)} />
                            </span>
                          ) : (
                            <span className="hp-glyph" aria-hidden="true">
                              <Icon name={row.icon} size={18} />
                            </span>
                          )}
                          <span className="hp-item-body">
                            <span className="hp-item-title">{row.title}</span>
                            {row.meta.map((line) => (
                              <span className="hp-item-meta" key={line}>
                                {line}
                              </span>
                            ))}
                          </span>
                          <span className="cp-price">{formatPrice(row.price)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="cp-subtotal">
                <span>جمع کل</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>
            </>
          )}

          <div className="hp-footer">
            <Link href="/cart" className="hp-cta" onClick={onClose}>
              تکمیل خرید
            </Link>
          </div>
        </div>
      </AnchoredPopover>
    </>
  );
}
