"use client";

import { useEffect } from "react";
import "./globals.css";

type GlobalErrorProps = { error: Error & { digest?: string }; reset: () => void };

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="fa" dir="rtl">
      <body>
        <main className="container narrow">
          <section className="result-card">
            <h1 className="h2">خطایی رخ داد</h1>
            <p className="muted">مشکلی در نمایش صفحه پیش آمد. لطفاً دوباره تلاش کنید.</p>
            <button type="button" className="btn btn-primary" onClick={reset}>
              تلاش دوباره
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
