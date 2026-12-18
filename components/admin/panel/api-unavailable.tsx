import Link from "next/link";

export function AdminApiUnavailable({ title }: { title: string }) {
  return (
    <section className="panel stack-sm" aria-labelledby="admin-api-unavailable-title">
      <h1 id="admin-api-unavailable-title" className="h2">{title}</h1>
      <p className="muted">
        برای این بخش در نسخه فعلی بک‌اند، API مدیریتی تعریف نشده است. برای جلوگیری از نمایش یا ثبت داده غیرواقعی، عملیات این صفحه غیرفعال است.
      </p>
      <div>
        <Link className="btn btn-ghost" href="/admin">بازگشت به داشبورد</Link>
      </div>
    </section>
  );
}
