"use client";

import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";

export type Action = { label: string; path: string; askReason?: boolean; method?: "POST" | "DELETE" };
type Row = { id: number; text: string; actions: Action[] };

export function ActionList<T>({ title, url, toRow }: { title: string; url: string; toRow: (item: T) => Row }) {
  const { data, error, mutate } = useSWR<T[]>(proxyPath(url), apiFetcher);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: Action) {
    const reason = action.askReason ? window.prompt("دلیل")?.trim() : undefined;
    if (action.askReason ? !reason : !window.confirm(`${action.label}؟`)) return;
    setBusy(true);
    setFailure(null);
    try {
      await apiMutate(action.path, reason ? { reason } : undefined, action.method);
      await mutate();
    } catch (caught) {
      setFailure(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="stack">
      <h1 className="h2">{title}</h1>
      {error || failure ? <Notice tone="error">{failure ?? errorMessage(error)}</Notice> : null}
      {data?.length === 0 ? <p className="muted">موردی وجود ندارد.</p> : null}
      {data?.map(toRow).map((row) => (
        <div key={row.id} className="panel stack-sm">
          <p>{row.text}</p>
          <div className="row">
            {row.actions.map((a) => (
              <button key={a.label} type="button" className="btn btn-ghost" disabled={busy} onClick={() => run(a)}>{a.label}</button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
