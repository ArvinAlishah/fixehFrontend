import type { Metadata } from "next";
import { MatchList } from "@/components/matches/match-list";

export const metadata: Metadata = {
  title: "بازی‌های باز",
  description: "به بازی‌های باز پدل بپیوندید و جای خالی را پیدا کنید.",
};

export default function MatchesPage() {
  return (
    <div className="container stack-xl">
      <header className="stack-sm">
        <p className="eyebrow">بازی‌های باز</p>
        <h1>به یک بازی بپیوندید</h1>
        <p className="muted">بازی‌هایی که هنوز جای خالی دارند را ببینید و همین حالا به آن‌ها بپیوندید.</p>
      </header>
      <MatchList />
    </div>
  );
}
