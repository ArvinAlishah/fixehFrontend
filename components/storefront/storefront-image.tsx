"use client";

import { useEffect, useState } from "react";
import { ImageIcon } from "./storefront-icons";

type SmartImageProps = {
  src: string | null | undefined;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  fetchPriority?: "high" | "low" | "auto";
  fallbackLabel?: string;
  sizes?: string;
};

export function SmartImage({
  src,
  alt,
  className,
  loading = "lazy",
  fetchPriority,
  fallbackLabel,
  sizes,
}: SmartImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [previousSrc, setPreviousSrc] = useState(src);
  if (previousSrc !== src) {
    setPreviousSrc(src);
    setFailedSrc(null);
  }

  useEffect(() => {
    if (failedSrc && failedSrc !== src) setFailedSrc(null);
  }, [src, failedSrc]);

  if (!src || failedSrc === src) {
    return (
      <span
        className={`sf-img-fallback${className ? ` ${className}` : ""}`}
        role={src ? "img" : undefined}
        aria-label={src ? alt : undefined}
        aria-hidden={src ? undefined : true}
      >
        {fallbackLabel ? (
          <span className="sf-img-fallback-label">{fallbackLabel}</span>
        ) : (
          <ImageIcon size={22} />
        )}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      sizes={sizes}
      onError={() => setFailedSrc(src)}
    />
  );
}
