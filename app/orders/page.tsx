import type { Metadata } from "next";
import { OrdersClient } from "@/components/store/orders-client";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "سبد خرید و سفارش‌ها",
  description: "سبد خرید رزرو زمین و محصولات غرفه‌های فیکسه، تکمیل سفارش و وضعیت پرداخت.",
  robots: { index: false },
};

export default async function OrdersPage() {
  const signedIn = await isSignedIn();

  return (
    <div className="container stack-xl">
      <header className="page-header">
        <h1>{signedIn ? "سبد خرید و سفارش‌های من" : "سبد خرید"}</h1>
        <p className="muted">
          {signedIn
            ? "اقلام سبد را بررسی کنید و سفارش‌های ثبت‌شده را ببینید."
            : "اقلام رزرو و کالاهای انتخابی خود را اینجا مدیریت کنید. برای پرداخت وارد حساب می‌شوید."}
        </p>
      </header>
      <OrdersClient isSignedIn={signedIn} />
    </div>
  );
}
