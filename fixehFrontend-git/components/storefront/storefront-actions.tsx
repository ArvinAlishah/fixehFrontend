"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckIcon, CopyIcon } from "./storefront-icons";

export function scrollToSection(id: string, updateHash = true) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  if (updateHash && window.location.hash !== `#${id}`) {
    window.history.replaceState(null, "", `#${id}`);
  }
}

type ScrollToButtonProps = {
  target: string;
  className?: string;
  children: ReactNode;
  label?: string;
};

export function ScrollToButton({ target, className, children, label }: ScrollToButtonProps) {
  return (
    <button type="button" className={className} onClick={() => scrollToSection(target)} aria-label={label}>
      {children}
    </button>
  );
}

type CopyAddressButtonProps = { value: string; className?: string };

export function CopyAddressButton({ value, className }: CopyAddressButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const area = document.createElement("textarea");
        area.value = value;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button type="button" className={className} onClick={copy} aria-live="polite">
      {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
      <span>{copied ? "کپی شد" : "کپی آدرس"}</span>
    </button>
  );
}
