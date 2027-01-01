import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { GateShell } from "@/components/panel/gate-shell";
import { RoleSwitchCard } from "@/components/panel/role-switch-card";
import { PermissionState } from "@/components/ui/state-views";
import { AdminShell } from "@/components/admin/panel/admin-shell";
import { resolveAdminGate } from "@/lib/admin-server";
import "@/components/admin/admin.css";
import "./management.css";

export const metadata: Metadata = {
  title: "پنل مدیریت",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const gate = await resolveAdminGate();

  if (gate.kind === "forbidden") {
    return (
      <GateShell title="دسترسی ندارید">
        <PermissionState
          title="این بخش فقط برای مدیران سایت در دسترس است"
          description="حساب فعلی شما دسترسی مدیریتی ندارد. با حساب مدیر وارد شوید یا به داشبورد خود برگردید."
          action={
            <Link className="btn btn-primary" href="/dashboard">
              بازگشت به داشبورد
            </Link>
          }
        />
      </GateShell>
    );
  }

  if (gate.kind === "switch-role") {
    return (
      <GateShell title="ورود به پنل مدیریت">
        <RoleSwitchCard
          role={gate.role}
          description="حساب شما دسترسی مدیریتی دارد. برای ورود به پنل مدیریت، به این نقش جابه‌جا شوید."
        />
      </GateShell>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
