import type { Metadata } from "next";
import { CoachList } from "@/components/coaches/coach-list";

export const metadata: Metadata = { title: "مربیان پدل" };

export default function CoachesPage() {
  return (
    <div className="container stack-xl">
      <header className="page-header">
        <h1>مربیان پدل</h1>
        <p className="muted">مربی مناسب خود را پیدا کنید، دانش‌آموزش شوید و ساعت تمرین رزرو کنید.</p>
      </header>
      <CoachList />
    </div>
  );
}
