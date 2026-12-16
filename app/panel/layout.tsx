import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./panel.css";
import { GateShell } from "@/components/panel/gate-shell";
import { OwnerApplyForm } from "@/components/panel/owner-apply-form";
import { OwnerPendingCard } from "@/components/panel/owner-pending-card";
import { PanelNav } from "@/components/panel/panel-nav";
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
      <PanelNav />
      <div className="panel-content">{children}</div>
    </div>
  );
}
