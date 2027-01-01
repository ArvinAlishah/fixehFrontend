import type { Metadata } from "next";
import { JoinByInvite } from "@/components/matches/join-by-invite";

type JoinByTokenPageProps = { params: Promise<{ token: string }> };

export const metadata: Metadata = {
  title: "پیوستن با دعوت‌نامه",
};

export default async function JoinByTokenPage({ params }: JoinByTokenPageProps) {
  const { token } = await params;

  return (
    <div className="container stack-xl">
      <header className="stack-sm">
        <p className="eyebrow">دعوت‌نامه</p>
        <h1>پیوستن به بازی</h1>
      </header>
      {token ? (
        <JoinByInvite token={token} />
      ) : (
        <p className="muted">لینک دعوت نامعتبر است.</p>
      )}
    </div>
  );
}
