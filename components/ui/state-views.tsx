"use client";

import type { ReactNode } from "react";
import { Notice } from "@/components/notice";
import { errorMessage, isPermissionError } from "@/lib/errors";
import "./state-views.css";

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
};

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="empty-state stack-sm state-block">
      <h2 className="h4">{title}</h2>
      {description ? <p className="muted state-description">{description}</p> : null}
      {action ? <div className="state-actions">{action}</div> : null}
    </div>
  );
}

type PermissionStateProps = {
  title?: string;
  description?: string;
  action?: ReactNode;
};

export function PermissionState({
  title = "به این بخش دسترسی ندارید",
  description = "این بخش فقط برای کاربران مجاز در دسترس است. اگر فکر می‌کنید اشتباه است، با پشتیبانی تماس بگیرید.",
  action,
}: PermissionStateProps) {
  return (
    <div className="empty-state stack-sm state-block" role="alert">
      <h2 className="h4">{title}</h2>
      <p className="muted state-description">{description}</p>
      {action ? <div className="state-actions">{action}</div> : null}
    </div>
  );
}

type ErrorStateProps = {
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
};

export function ErrorState({ error, onRetry, retryLabel = "تلاش دوباره" }: ErrorStateProps) {
  if (isPermissionError(error)) return <PermissionState />;
  return (
    <div className="state-block stack-sm" role="alert">
      <Notice tone="error">{errorMessage(error)}</Notice>
      {onRetry ? (
        <div className="state-actions">
          <button type="button" className="btn btn-ghost" onClick={onRetry}>
            {retryLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}

type ListSkeletonProps = {
  rows?: number;
  label?: string;
  variant?: "list" | "cards" | "table";
};

export function ListSkeleton({ rows = 4, label = "در حال بارگذاری…", variant = "list" }: ListSkeletonProps) {
  return (
    <div className={`state-skeleton state-skeleton-${variant}`} role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="skeleton-card state-skeleton-row" aria-hidden="true" />
      ))}
    </div>
  );
}
