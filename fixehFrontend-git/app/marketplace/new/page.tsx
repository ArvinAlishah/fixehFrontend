import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ListingForm } from "@/components/marketplace/listing-form";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "ثبت آگهی جدید",
  description: "ثبت آگهی فروش زمین، باشگاه یا سهم در بازار پدل.",
  robots: { index: false },
};

export default async function NewListingPage() {
  if (!(await isSignedIn())) redirect("/login?next=/marketplace/new");

  return (
    <div className="container stack-xl">
      <header className="page-header">
        <p><a href="/kyc">برای ثبت آگهی، احراز هویت لازم است.</a></p>
      <h1>ثبت آگهی جدید</h1>
        <p className="muted">
          اطلاعات ملک را وارد کنید؛ آگهی ابتدا پیش‌نویس است و پس از ارسال برای بررسی و تأیید مدیریت منتشر می‌شود.
        </p>
      </header>
      <ListingForm />
    </div>
  );
}
