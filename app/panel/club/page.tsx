import { ClubEditor } from "@/components/panel/club-editor";

export default function PanelClubPage() {
  return (
    <div className="stack">
      <header className="page-header">
        <h1 className="h3">اطلاعات باشگاه</h1>
        <p className="muted">مشخصات، عکس‌ها و امکانات باشگاه را مدیریت کنید.</p>
      </header>
      <ClubEditor />
    </div>
  );
}
