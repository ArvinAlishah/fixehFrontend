import { notFound } from "next/navigation";
import { BlockButton } from "@/components/friends/block-button";
import { fetchPublic } from "@/lib/api";

type Player = { playerProfileId: number; name: string; skillLevel: number | null; ratingAverage: number; ratingCount: number; matchesPlayed: number };
const LEVELS = ["", "مبتدی", "متوسط", "نیمه‌حرفه‌ای", "پیشرفته", "حرفه‌ای"];

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const player = await fetchPublic<Player>(`players/${id}`, 60);
  if (!player) notFound();
  return (
    <div className="container narrow">
      <section className="panel stack-sm">
        <h1 className="h2">{player.name}</h1>
        <p>سطح: {player.skillLevel ? LEVELS[player.skillLevel] : "ثبت نشده"}</p>
        <p>امتیاز: {player.ratingCount ? `${player.ratingAverage.toLocaleString("fa-IR")} از ${player.ratingCount.toLocaleString("fa-IR")} رأی` : "هنوز امتیازی ندارد"}</p>
        <p>بازی‌های انجام‌شده: {player.matchesPlayed.toLocaleString("fa-IR")}</p>
        <BlockButton playerProfileId={player.playerProfileId} />
        <a href="/friends/blocked">فهرست مسدودشده‌ها</a>
      </section>
    </div>
  );
}
