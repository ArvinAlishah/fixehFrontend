import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MyListings } from "@/components/marketplace/my-listings";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "آگهی‌های من",
  description: "مدیریت آگهی‌های فروش زمین، باشگاه و سهم شما.",
  robots: { index: false },
};

export default async function MyListingsPage() {
  if (!(await isSignedIn())) redirect("/login?next=/marketplace/mine");

  return (
    <div className="container stack-xl">
      <header className="page-header">
        <h1>آگهی‌های من</h1>
        <p className="muted">وضعیت، ویرایش و حذف آگهی‌های ثبت‌شده‌ی شما.</p>
      </header>
      <MyListings />
    </div>
  );
}
