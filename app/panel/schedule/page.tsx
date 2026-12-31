import { ScheduleManager } from "@/components/panel/schedule-manager";

export default function PanelSchedulePage() {
  return (
    <div className="stack">
      <header className="page-header">
        <h1 className="h3">برنامه زمانی باشگاه</h1>
        <p className="muted">ساعات کاری، روزهای تعطیل و سانس‌های قابل رزرو را از یک محل مدیریت کنید.</p>
      </header>
      <ScheduleManager />
    </div>
  );
}
