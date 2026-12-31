"use client";

import { apiMutate } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";

export function BlockButton({ playerProfileId }: { playerProfileId: number }) {
  async function block() {
    if (!window.confirm("این کاربر مسدود شود؟")) return;
    try {
      await apiMutate(`friends/blocks/${playerProfileId}`);
      window.alert("کاربر مسدود شد.");
    } catch (caught) {
      window.alert(errorMessage(caught));
    }
  }
  return <button type="button" className="btn btn-ghost" onClick={block}>مسدود کردن</button>;
}
