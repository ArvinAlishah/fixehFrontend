import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/register-form";
import { safeNextPath } from "@/lib/navigation";

export const metadata: Metadata = {
  title: "ثبت‌نام",
};

type RegisterPageProps = { searchParams: Promise<{ next?: string }> };

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(next);
  const loginHref = `/login?next=${encodeURIComponent(nextPath)}`;

  return (
    <div className="auth-layout">
      <section className="auth-card" aria-labelledby="register-heading">
        <div className="stack-sm">
          <h1 id="register-heading" className="h2">
            ساخت حساب کاربری
          </h1>
          <p className="muted small">برای رزرو زمین و مدیریت رزروهای خود ثبت‌نام کنید.</p>
        </div>
        <RegisterForm nextPath={nextPath} />
        <p className="small muted">
          قبلاً ثبت‌نام کرده‌اید؟ <Link href={loginHref}>وارد شوید</Link>
        </p>
      </section>
    </div>
  );
}
