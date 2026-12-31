import { DashboardOverview } from "@/components/panel/dashboard-overview";

export default function PanelDashboardPage() {
  return (
    <div className="stack">
      <header className="page-header">
        <h1 className="h3">داشبورد باشگاه</h1>
        <p className="muted">خلاصه رزروها، درآمد و وضعیت باشگاه شما.</p>
      </header>
      <DashboardOverview />
    </div>
  );
}
