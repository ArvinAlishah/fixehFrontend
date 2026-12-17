"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { BottomNav } from "./bottom-nav";
import { TopBar } from "./top-bar";
import "./shell.css";

export function AppShell({ isSignedIn, children }: { isSignedIn: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);

  // اسکرول درون main انجام می‌شود؛ با تعویض صفحه باید به بالای صفحه‌ی جدید برگردیم.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="shell">
      <TopBar />
      <main id="main" className="shell-main" ref={mainRef}>
        <div className="shell-content" key={pathname}>
          {children}
        </div>
      </main>
      <BottomNav isSignedIn={isSignedIn} />
    </div>
  );
}
