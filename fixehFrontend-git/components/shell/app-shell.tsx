"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { FixshoModal } from "@/components/home/fixsho-modal";
import { BottomNav } from "./bottom-nav";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import "@/components/home/home.css";
import "./shell.css";

export function AppShell({ isSignedIn, currentRole, children }: { isSignedIn: boolean; currentRole?: string | null; children: ReactNode }) {
  const pathname = usePathname();
  const [fixshoOpen, setFixshoOpen] = useState(false);

  // Document scrolling keeps the scrollbar at the browser's right edge.
  useEffect(() => {
    if (window.location.hash) {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const scrollToHash = () => {
        document.getElementById(id)?.scrollIntoView({ block: "start" });
      };
      const frame = window.requestAnimationFrame(scrollToHash);
      const timer = window.setTimeout(scrollToHash, 120);
      return () => {
        window.cancelAnimationFrame(frame);
        window.clearTimeout(timer);
      };
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  useEffect(() => {
    setFixshoOpen(false);
  }, [pathname]);

  // فضاهای عملیاتی پنل مدیریت و پنل باشگاه shell مستقل دارند؛ هدر و ناوبری عمومی روی آن‌ها نمایش داده نمی‌شود.
  if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/panel" || pathname.startsWith("/panel/")) {
    return <main id="main" className={pathname.startsWith("/panel") ? "club-workspace-root" : undefined}>{children}</main>;
  }

  const openFixsho = () => setFixshoOpen(true);
  const header = (
    <SiteHeader isSignedIn={isSignedIn} onOpenFixsho={openFixsho} isFixshoOpen={fixshoOpen} />
  );
  const dock = (
    <BottomNav
      isSignedIn={isSignedIn}
      onOpenFixsho={openFixsho}
      isFixshoOpen={fixshoOpen}
    />
  );
  const fixsho = fixshoOpen ? (
    <FixshoModal isSignedIn={isSignedIn} onClose={() => setFixshoOpen(false)} />
  ) : null;

  // صفحه باشگاه همان پوسته صفحه اصلی (هدر، فوتر، منوی پایین و hover آن‌ها) را می‌گیرد.
  const isClubPage = /^\/clubs\/\d+$/.test(pathname);

  const isCourtPage = /^\/courts\/\d+$/.test(pathname);

  if (pathname === "/" || isClubPage || isCourtPage) {
    return (
      <div className="fxh-app">
        {header}
        {isClubPage || isCourtPage ? <main id="main" className="fcb-main">{children}</main> : children}
        <SiteFooter isSignedIn={isSignedIn} currentRole={currentRole} />
        {/* صفحه زمین نوار رزرو ثابت دارد، پس منوی پایین نمایش داده نمی‌شود. */}
        {isCourtPage ? null : dock}
        {isCourtPage ? null : fixsho}
      </div>
    );
  }

  return (
    <div className="shell">
      {header}
      <main id="main" className="shell-main">
        <div className="shell-content" key={pathname}>
          {children}
        </div>
        <SiteFooter isSignedIn={isSignedIn} currentRole={currentRole} />
      </main>
      {dock}
      {fixsho}
    </div>
  );
}
