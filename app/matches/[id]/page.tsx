import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MatchDetailView } from "@/components/matches/match-detail-view";

type MatchPageProps = { params: Promise<{ id: string }> };

function parseId(rawId: string): number | null {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const metadata: Metadata = {
  title: "جزئیات بازی باز",
};

export default async function MatchPage({ params }: MatchPageProps) {
  const matchId = parseId((await params).id);
  if (matchId === null) notFound();

  return (
    <div className="container stack-xl">
      <MatchDetailView matchId={matchId} />
    </div>
  );
}
