"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import useSWR, { mutate } from "swr";
import { AnchoredPopover } from "@/components/ui/anchored-popover";
import { apiMutate } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatDay, parseApiDateTime } from "@/lib/format";
import { toPersianDigits } from "@/lib/jalali";
import {
  fetchNotificationsPreview,
  isNotificationsKey,
  NOTIFICATIONS_MARK_ALL_READ,
  notificationsKeys,
  type NotificationPreviewItem,
  type NotificationsPreview,
} from "@/lib/notifications";
import { Icon } from "./icons";
import type { IconName } from "./nav-config";
import "./header-popovers.css";

const POPOVER_ID = "site-notifications-popover";
const PREVIEW_LIMIT = 5;

const NOTIFICATION_ICONS: Record<string, IconName> = {
  booking: "calendar",
  match: "whistle",
  waitlist: "clock",
  wallet: "wallet",
  listing: "store",
  order: "bag",
  tournament: "trophy",
  rating: "star",
  feedback: "send",
  follow: "users",
  like: "heart",
  comment: "message",
  system: "bell",
};

type NotificationPopoverProps = {
  isSignedIn: boolean;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
};

function iconFor(key: string): IconName {
  return NOTIFICATION_ICONS[key.trim().toLowerCase()] ?? "bell";
}

function relativeTimeFa(value: string): string {
  if (!value) return "";
  const time = parseApiDateTime(value).getTime();
  if (!Number.isFinite(time)) return "";
  const diffSeconds = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSeconds < 60) return "هم‌اکنون";
  const minutes = Math.floor(diffSeconds / 60);
  if (minutes < 60) return `${toPersianDigits(minutes)} دقیقه پیش`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${toPersianDigits(hours)} ساعت پیش`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "دیروز";
  if (days < 30) return `${toPersianDigits(days)} روز پیش`;
  return formatDay(new Date(time));
}

function NotificationSkeleton() {
  return (
    <div className="hp-skel" role="status" aria-label="در حال بارگذاری اعلان‌ها">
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

function NotificationRow({ item, time, onClose }: { item: NotificationPreviewItem; time: string; onClose: () => void }) {
  const title = item.title.trim() || item.typeText.trim() || "اعلان";
  const targetUrl = item.targetUrl?.trim() || null;
  const content = (
    <>
      <span className="hp-glyph" aria-hidden="true">
        <Icon name={iconFor(item.icon)} size={18} />
      </span>
      <span className="hp-item-body">
        <span className="hp-item-title">{title}</span>
        {item.shortMessage.trim() ? (
          <span className="hp-item-meta hp-item-message">{item.shortMessage}</span>
        ) : null}
        {time ? <span className="hp-item-meta">{time}</span> : null}
      </span>
      {!item.isRead ? <span className="hp-dot" role="img" aria-label="خوانده‌نشده" /> : null}
    </>
  );

  if (targetUrl) {
    return (
      <Link href={targetUrl} className="hp-item" data-unread={!item.isRead} onClick={onClose}>
        {content}
      </Link>
    );
  }
  return (
    <div className="hp-item" data-unread={!item.isRead} data-static="true">
      {content}
    </div>
  );
}

export function NotificationPopover({ isSignedIn, open, onToggle, onClose }: NotificationPopoverProps) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const preview = useSWR<NotificationsPreview>(
    isSignedIn ? notificationsKeys.preview : null,
    fetchNotificationsPreview,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  useEffect(() => {
    if (!open) {
      setActionError(null);
      return;
    }
    if (isSignedIn) void preview.mutate();
  }, [open, isSignedIn]);

  const unread = isSignedIn ? (preview.data?.unreadCount ?? 0) : 0;
  const items = Array.isArray(preview.data?.items) ? preview.data.items.slice(0, PREVIEW_LIMIT) : [];
  const unreadLabel = unread > 99 ? `${toPersianDigits(99)}+` : toPersianDigits(unread);

  async function markAllRead() {
    if (!isSignedIn || unread === 0 || markingAll) return;
    setMarkingAll(true);
    setActionError(null);
    try {
      await apiMutate(NOTIFICATIONS_MARK_ALL_READ);
      await Promise.all([mutate(notificationsKeys.preview), mutate(isNotificationsKey)]);
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className="fxh-icon-btn fxh-notif-btn fxh-pop-trigger"
        aria-label={unread > 0 ? `اعلانات، ${unreadLabel} مورد خوانده‌نشده` : "اعلانات"}
        title="اعلانات"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={POPOVER_ID}
        onClick={onToggle}
      >
        <Icon name="bell" size={18} />
        {isSignedIn && unread > 0 ? (
          <span className="fxh-cart-badge" aria-hidden="true">
            {unreadLabel}
          </span>
        ) : null}
      </button>

      <AnchoredPopover
        id={POPOVER_ID}
        open={open}
        onClose={onClose}
        anchorRef={anchorRef}
        label="اعلانات"
        className="hp-notifications"
      >
        <div className="hp">
          <div className="hp-head">
            <h2 className="hp-title">اعلانات</h2>
            {isSignedIn && unread > 0 ? <span className="hp-count">{formatCount(unread)}</span> : null}
            <button
              type="button"
              className="hp-head-action"
              onClick={() => void markAllRead()}
              disabled={!isSignedIn || unread === 0 || markingAll}
            >
              {markingAll ? "در حال خواندن…" : "خواندن همه"}
            </button>
          </div>

          <div className="hp-scroll">
            {!isSignedIn ? (
              <div className="hp-empty">
                <span className="hp-empty-icon" aria-hidden="true">
                  <Icon name="bell" size={20} />
                </span>
                <p className="hp-empty-title">اعلان‌هایتان را از دست ندهید</p>
                <p>برای دیدن اعلان‌های رزرو و پیام‌ها وارد حساب شوید.</p>
                <Link href="/login" className="hp-footer-link hp-empty-action" onClick={onClose}>
                  ورود به حساب
                </Link>
              </div>
            ) : preview.isLoading && !preview.data ? (
              <NotificationSkeleton />
            ) : preview.error && !preview.data ? (
              <div className="hp-state" role="alert">
                <p className="hp-empty-title">دریافت اعلان‌ها ممکن نشد</p>
                <p>{errorMessage(preview.error)}</p>
                <button type="button" className="hp-retry" onClick={() => void preview.mutate()}>
                  تلاش دوباره
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="hp-empty">
                <span className="hp-empty-icon" aria-hidden="true">
                  <Icon name="bell" size={20} />
                </span>
                <p className="hp-empty-title">اعلان جدیدی ندارید</p>
                <p>اعلان‌های رزرو، پیگیری و پیام‌های شما اینجا نمایش داده می‌شوند.</p>
                <Link href="/clubs" className="hp-footer-link hp-empty-action" onClick={onClose}>
                  رزرو جدید
                </Link>
              </div>
            ) : (
              <ul className="hp-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <NotificationRow item={item} time={relativeTimeFa(item.createdAt)} onClose={onClose} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {actionError ? (
            <p className="hp-error" role="alert">
              {actionError}
            </p>
          ) : null}

          <div className="hp-footer">
            <Link href="/notifications" className="hp-footer-link" onClick={onClose}>
              مشاهده بیشتر
            </Link>
          </div>
        </div>
      </AnchoredPopover>
    </>
  );
}
