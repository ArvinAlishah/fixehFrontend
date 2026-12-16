"use client";

import Link from "next/link";
import { useEffect } from "react";

type ErrorPageProps = { error: Error & { digest?: string }; reset: () => void };

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container narrow">
      <section className="result-card">
        <h1 className="h2">خطایی رخ داد</h1>
        <p className="muted">مشکلی در نمایش این صفحه پیش آمد. لطفاً دوباره تلاش کنید.</p>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={reset}>
            تلاش دوباره
          </button>
          <Link className="btn" href="/">
            بازگشت به صفحه اصلی
          </Link>
        </div>
      </section>
    </div>
  );
}
