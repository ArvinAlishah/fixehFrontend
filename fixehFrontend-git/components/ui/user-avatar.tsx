"use client";

import { useState, type CSSProperties } from "react";
import { resolveMediaUrl } from "@/lib/format";
import "./user-avatar.css";

type UserAvatarProps = {
  src?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
  alt?: string;
};

function UserGlyph() {
  return (
    <svg
      className="user-avatar-glyph"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="8.5" r="3.4" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
    </svg>
  );
}

export function UserAvatar({ src, name, size = 40, className, alt }: UserAvatarProps) {
  const resolved = resolveMediaUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(resolved) && failedSrc !== resolved;
  const trimmedName = name?.trim() ?? "";
  const initial = trimmedName ? (Array.from(trimmedName)[0] ?? "") : "";
  const label = alt ?? (trimmedName ? `تصویر پروفایل ${trimmedName}` : "تصویر پروفایل");

  return (
    <span
      className={className ? `user-avatar ${className}` : "user-avatar"}
      style={{ "--user-avatar-size": `${size}px` } as CSSProperties}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      {showImage && resolved ? (
        <img
          src={resolved}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(resolved)}
        />
      ) : initial ? (
        <span className="user-avatar-fallback" aria-hidden="true">
          {initial}
        </span>
      ) : (
        <UserGlyph />
      )}
    </span>
  );
}
