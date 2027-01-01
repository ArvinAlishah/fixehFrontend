import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./panel.css";
import { GateShell } from "@/components/panel/gate-shell";
import { OwnerApplyForm } from "@/components/panel/owner-apply-form";
import { OwnerPendingCard } from "@/components/panel/owner-pending-card";
import { PanelNav } from "@/components/panel/panel-nav";
import Link from "next/link";
import { BrandMark, Icon } from "@/components/shell/icons";
import { LogoutButton } from "@/components/logout-button";
import { RoleSwitchCard } from "@/components/panel/role-switch-card";
import { resolveOwnerGate } from "@/lib/owner-server";

export const metadata: Metadata = {
  title: "پنل باشگاه",
  robots: { index: false, follow: false },
};

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const gate = await resolveOwnerGate();

  if (gate.kind === "apply") {
    return (
      <GateShell title="درخواست اجاره‌دهی زمین">
        <OwnerApplyForm />
      </GateShell>
    );
  }

  if (gate.kind === "pending") {
    return (
      <GateShell title="حساب اجاره‌دهنده">
        <OwnerPendingCard profile={gate.profile} />
      </GateShell>
    );
  }

  if (gate.kind === "switch-role") {
    return (
      <GateShell title="ورود به پنل باشگاه">
        <RoleSwitchCard />
      </GateShell>
    );
  }

  return (
    <div className="container panel-layout">
      <aside className="panel-sidebar">
        <Link href="/panel" className="panel-sidebar-brand" aria-label="فیکسه، پنل باشگاه">
          <BrandMark />
          <span><strong>فیکسه</strong><small>مدیریت باشگاه</small></span>
        </Link>
        <PanelNav />
        <Link className="panel-sidebar-back" href="/dashboard">
          <Icon name="home" size={17} />
          <span>بازگشت به فضای بازیکن</span>
        </Link>
      </aside>
      <main className="panel-main">
        <header className="panel-workspace-head">
          <div>
            <span className="panel-workspace-kicker">FIXEH · CLUB WORKSPACE</span>
            <h1>مدیریت باشگاه</h1>
          </div>
          <div className="panel-workspace-actions">
            <Link className="btn btn-primary" href="/panel/schedule">
              <Icon name="calendar" size={17} />
              <span>تنظیم برنامه زمانی</span>
            </Link>
            <LogoutButton />
          </div>
        </header>
        <div className="panel-content">{children}</div>
      </main>
    </div>
  );
}
