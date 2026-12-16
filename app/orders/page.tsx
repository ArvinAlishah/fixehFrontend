import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OrderList } from "@/components/store/order-list";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "سفارش‌های من",
  description: "سفارش‌های فروشگاه باشگاه‌ها، وضعیت پرداخت و ارسال آنها.",
  robots: { index: false },
};

export default async function OrdersPage() {
  if (!(await isSignedIn())) redirect("/login?next=/orders");

  return (
    <div className="container stack-xl">
      <header className="page-header">
        <h1>سفارش‌های من</h1>
        <p className="muted">سفارش‌های ثبت‌شده از فروشگاه باشگاه‌ها و وضعیت پرداخت آنها.</p>
      </header>
      <OrderList />
    </div>
  );
}
