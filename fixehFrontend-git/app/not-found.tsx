import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "صفحه پیدا نشد",
};

export default function NotFound() {
  return (
    <div className="container narrow">
      <section className="result-card">
        <h1 className="h2">صفحه مورد نظر پیدا نشد</h1>
        <p className="muted">نشانی وارد شده اشتباه است یا این صفحه دیگر وجود ندارد.</p>
        <Link className="btn btn-primary" href="/">
          بازگشت به صفحه اصلی
        </Link>
      </section>
    </div>
  );
}
