"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";

type JoinMatchButtonProps = { matchId: number };

export function JoinMatchButton({ matchId }: JoinMatchButtonProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleJoin() {
    setError(null);
    setIsPending(true);
    try {
      await apiMutate(`matches/${matchId}/join`);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="stack-sm">
      {error ? <Notice tone="error">{error}</Notice> : null}
      <button type="button" className="btn btn-primary btn-block" onClick={handleJoin} disabled={isPending}>
        {isPending ? "در حال ثبت..." : "پیوستن به بازی"}
      </button>
    </div>
  );
}
