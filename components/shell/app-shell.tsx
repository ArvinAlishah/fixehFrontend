"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FixshoModal } from "@/components/home/fixsho-modal";
import { BottomNav } from "./bottom-nav";
import { SiteFooter } from "./site-footer";
import { SupportFab } from "./support-fab";
import { TopBar } from "./top-bar";
import "@/components/home/home.css";
import "./shell.css";

export function AppShell({ isSignedIn, children }: { isSignedIn: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);
  const [fixshoOpen, setFixshoOpen] = useState(false);

  // اسکرول درون main انجام می‌شود؛ با تعویض صفحه باید به بالای صفحه‌ی جدید برگردیم.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  useEffect(() => {
    setFixshoOpen(false);
  }, [pathname]);

  return (
    <div className="shell">
      <TopBar isSignedIn={isSignedIn} />
      <main id="main" className="shell-main" ref={mainRef}>
        <div className="shell-content" key={pathname}>
          {children}
        </div>
        <SiteFooter />
      </main>
      <div className="nav-dock">
        <BottomNav
          isSignedIn={isSignedIn}
          onOpenFixsho={() => setFixshoOpen(true)}
          isFixshoOpen={fixshoOpen}
        />
        <SupportFab />
      </div>
      {fixshoOpen ? (
        <FixshoModal isSignedIn={isSignedIn} onClose={() => setFixshoOpen(false)} />
      ) : null}
    </div>
  );
}
