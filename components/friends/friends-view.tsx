"use client";

import useSWR, { mutate } from "swr";
import { useState } from "react";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount, resolveMediaUrl } from "@/lib/format";
import "@/components/coaches/coaches.css";

type Friend = { playerProfileId: number; name: string; avatarUrl: string | null; skillLevel: number | null };
type FriendRequest = { id: number; player: Friend; isIncoming: boolean };

const FRIENDS = proxyPath("friends");
const REQUESTS = proxyPath("friends/requests");

function Person({ friend }: { friend: Friend }) {
  const src = resolveMediaUrl(friend.avatarUrl);
  return (
    <span className="coach-head">
      <span className="coach-avatar" aria-hidden="true" style={{ width: 40, height: 40 }}>{src ? <img src={src} alt="" /> : friend.name.charAt(0)}</span>
      <span>{friend.name}</span>
    </span>
  );
}

export function FriendsView() {
  const friends = useSWR<Friend[]>(FRIENDS, apiFetcher);
  const requests = useSWR<FriendRequest[]>(REQUESTS, apiFetcher);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function act(path: string, method: "POST" | "DELETE" = "POST") {
    setBusy(true);
    setMessage(null);
    try {
      await apiMutate(path, method === "POST" ? {} : undefined, method);
      await Promise.all([mutate(FRIENDS), mutate(REQUESTS)]);
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const incoming = requests.data?.filter((r) => r.isIncoming) ?? [];
  const outgoing = requests.data?.filter((r) => !r.isIncoming) ?? [];

  return (
    <div className="stack-xl">
      {message ? <Notice tone="error">{message}</Notice> : null}
      {friends.error ? <Notice tone="error">{errorMessage(friends.error)}</Notice> : null}

      <section className="panel stack-sm" aria-labelledby="fr-in">
        <h2 id="fr-in" className="h3">درخواست‌های دریافتی ({formatCount(incoming.length)})</h2>
        {incoming.length === 0 ? <p className="muted small">درخواستی ندارید.</p> : incoming.map((r) => (
          <div key={r.id} className="friend-row">
            <Person friend={r.player} />
            <span className="row">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(`friends/requests/${r.id}/accept`)}>قبول</button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(`friends/requests/${r.id}/reject`)}>رد</button>
            </span>
          </div>
        ))}
      </section>

      {outgoing.length > 0 ? (
        <section className="panel stack-sm" aria-labelledby="fr-out">
          <h2 id="fr-out" className="h3">درخواست‌های ارسالی</h2>
          {outgoing.map((r) => (
            <div key={r.id} className="friend-row">
              <Person friend={r.player} />
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(`friends/requests/${r.id}`, "DELETE")}>لغو درخواست</button>
            </div>
          ))}
        </section>
      ) : null}

      <section className="panel stack-sm" aria-labelledby="fr-list">
        <h2 id="fr-list" className="h3">دوستان من ({formatCount(friends.data?.length ?? 0)})</h2>
        <p className="muted small">برای افزودن دوست، از صفحه‌ی یک بازی باز روی نام هم‌بازی‌ها درخواست دوستی بفرستید.</p>
        {friends.isLoading ? <p className="muted" role="status">در حال دریافت…</p> : null}
        {friends.data?.length === 0 ? <p className="muted small">هنوز دوستی ندارید.</p> : null}
        {friends.data?.map((f) => (
          <div key={f.playerProfileId} className="friend-row">
            <Person friend={f} />
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => act(`friends/${f.playerProfileId}`, "DELETE")}>حذف</button>
          </div>
        ))}
      </section>
    </div>
  );
}
