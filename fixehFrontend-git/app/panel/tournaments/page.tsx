import { TournamentManager } from "@/components/panel/tournament-manager";

export default function PanelTournamentsPage() {
  return (
    <div className="stack">
      <header className="page-header">
        <h1 className="h3">تورنمنت‌ها</h1>
        <p className="muted">تورنمنت‌های باشگاه را بسازید؛ ثبت‌نام، سیدها، زمان‌بندی و نتایج را مدیریت کنید.</p>
      </header>
      <TournamentManager />
    </div>
  );
}
