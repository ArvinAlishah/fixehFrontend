import type { Metadata } from "next";
import { CartPageClient } from "@/components/store/cart-page-client";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "سبد خرید",
  description: "سبد خرید رزرو زمین و محصولات غرفه‌های فیکسه؛ بررسی اقلام پیش از تسویه حساب.",
  robots: { index: false },
};

export default async function CartPage() {
  const signedIn = await isSignedIn();

  return (
    <div className="container stack-xl">
      <header className="page-header">
        <h1>سبد خرید</h1>
        <p className="muted">اقلام رزرو زمین و کالاهای انتخابی خود را پیش از تسویه حساب بررسی کنید.</p>
      </header>
      <CartPageClient isSignedIn={signedIn} />
    </div>
  );
}
