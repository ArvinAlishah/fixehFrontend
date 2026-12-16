import { OwnerProfileForm } from "@/components/panel/owner-profile-form";

export default function PanelSettingsPage() {
  return (
    <div className="stack">
      <header className="page-header">
        <h1 className="h3">حساب اجاره‌دهنده</h1>
        <p className="muted">اطلاعات کسب‌وکار و راه ارتباطی خود را به‌روز کنید.</p>
      </header>
      <OwnerProfileForm />
    </div>
  );
}
