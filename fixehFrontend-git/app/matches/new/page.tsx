import type { Metadata } from "next";
import { MatchForm } from "@/components/matches/match-form";

export const metadata: Metadata = { title: "ساخت بازی", robots: { index: false } };

export default function NewMatchPage() {
  return (
    <div className="container narrow stack">
      <h1 className="h2">ساخت بازی جدید</h1>
      <MatchForm />
    </div>
  );
}
