import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { safeNextPath } from "@/lib/navigation";

export const metadata: Metadata = {
  title: "ورود",
};

type LoginPageProps = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(next);
  const registerHref = `/register?next=${encodeURIComponent(nextPath)}`;

  return (
    <div className="auth-layout">
      <section className="auth-card" aria-labelledby="login-heading">
        <div className="stack-sm">
          <h1 id="login-heading" className="h2">
            ورود به حساب
          </h1>
          <p className="muted small">شماره موبایل و رمز عبور خود را وارد کنید.</p>
        </div>
        <LoginForm nextPath={nextPath} />
        <p className="small muted">
          حساب ندارید؟ <Link href={registerHref}>ثبت‌نام کنید</Link>
        </p>
      </section>
    </div>
  );
}
