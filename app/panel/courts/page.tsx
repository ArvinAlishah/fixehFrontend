import { CourtManager } from "@/components/panel/court-manager";

export default function PanelCourtsPage() {
  return (
    <div className="stack">
      <header className="page-header">
        <h1 className="h3">زمین‌ها</h1>
        <p className="muted">زمین‌های باشگاه، قیمت، امکانات و عکس‌ها را مدیریت کنید.</p>
      </header>
      <CourtManager />
    </div>
  );
}
