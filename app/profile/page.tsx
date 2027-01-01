import type { Metadata } from "next";
import Link from "next/link";
import { isSignedIn } from "@/lib/session";
import { forwardToApi } from "@/lib/api";
import { ProfileHub } from "@/components/profile/profile-hub";
import "@/components/profile/profile.css";

export const metadata: Metadata = { title: "پروفایل من" };

export default async function ProfilePage() {
  if (!(await isSignedIn())) return (
    <div className="container"><section className="card profile-guest">
      <h1>پروفایل من</h1><p className="muted">رزروها، فعالیت‌ها و حساب شما در یک جا. برای ادامه وارد شوید.</p>
      <Link href="/login?next=/profile" className="btn btn-primary">ورود به حساب</Link>
    </section></div>
  );
  const canManageClub = await forwardToApi("auth/roles").then(async (response) => {
    if (!response.ok) return false;
    const payload: { roles?: unknown } = await response.json();
    return Array.isArray(payload.roles) && payload.roles.some((role) => ["ClubManager", "ClubEmployee"].includes(String(role)));
  }).catch(() => false);
  return <ProfileHub canManageClub={canManageClub} />;
}
