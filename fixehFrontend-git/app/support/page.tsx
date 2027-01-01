import type { Metadata } from "next";
import { FeedbackView } from "@/components/support/feedback-view";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "پشتیبانی و بازخورد",
  description: "ارسال پیشنهاد، گزارش خطا و شکایت و پیگیری پاسخ آنها.",
};

export default async function SupportPage() {
  const signedIn = await isSignedIn();

  return (
    <div className="container stack-xl">
      <header className="page-header">
        <h1>پشتیبانی و بازخورد</h1>
        <p className="muted">نظر شما به بهتر شدن سرویس کمک می‌کند؛ پاسخ‌ها در بخش «بازخوردهای من» و اعلان‌ها نمایش داده می‌شود.</p>
      </header>
      <FeedbackView signedIn={signedIn} />
    </div>
  );
}
