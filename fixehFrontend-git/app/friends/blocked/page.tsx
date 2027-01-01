"use client";

import { ActionList } from "@/components/action-list";

type Player = { playerProfileId: number; name: string };

export default function BlockedPage() {
  return <ActionList<Player> title="کاربران مسدودشده" url="friends/blocks" toRow={(p) => ({
    id: p.playerProfileId, text: p.name,
    actions: [{ label: "رفع مسدودیت", path: `friends/blocks/${p.playerProfileId}`, method: "DELETE" }],
  })} />;
}
