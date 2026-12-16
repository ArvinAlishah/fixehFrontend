import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TournamentDetailView } from "@/components/tournaments/tournament-detail-view";
import { isSignedIn } from "@/lib/session";

type TournamentPageProps = { params: Promise<{ id: string }> };

function parseId(rawId: string): number | null {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const metadata: Metadata = {
  title: "جزئیات تورنمنت",
};

export default async function TournamentPage({ params }: TournamentPageProps) {
  const tournamentId = parseId((await params).id);
  if (tournamentId === null) notFound();

  const signedIn = await isSignedIn();

  return (
    <div className="container stack-xl">
      <TournamentDetailView tournamentId={tournamentId} isSignedIn={signedIn} />
    </div>
  );
}
