import type { ReactNode } from "react";

// A responsive grid keeps every court visible and makes the booking choice explicit.
export function CourtShelf({ children, label }: { children: ReactNode; label: string }) {
  return <ul className="sf-court-grid sf-shelf-track" aria-label={label}>{children}</ul>;
}
