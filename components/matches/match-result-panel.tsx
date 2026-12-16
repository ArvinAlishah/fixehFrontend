"use client";

import { useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount, formatDateTime, parseApiDateTime } from "@/lib/format";
import type { MatchResultState } from "@/lib/matches";

type TeamChoice = "" | "A" | "B";
type SetRow = { a: string; b: string };

const MAX_SETS = 3;

function ResultView({ state, onEdit, onDelete, busy }: { state: MatchResultState; onEdit: () => void; onDelete: () => void; busy: boolean }) {
  const result = state.result!;
  const teams = [1, 2].map((team) => ({ team, label: team === 1 ? "تیم A" : "تیم B", players: result.players.filter((p) => p.team === team) }));

  return (
    <div className="stack-sm">
      <div className="result-teams">
        {teams.map(({ team, label, players }) => (
          <div key={team} className={`result-team${result.winnerTeam === team ? " result-team-win" : ""}`}>
            <p className="b small">{label} {result.winnerTeam === team ? <span className="badge badge-success">برنده</span> : null}</p>
            <ul>{players.map((p) => <li key={p.playerProfileId}>{p.name}</li>)}</ul>
          </div>
        ))}
      </div>
      <p className="small">امتیاز ست‌ها (تیم A - تیم B): <strong dir="ltr">{result.sets.map((s) => `${s.teamA}-${s.teamB}`).join("   ")}</strong></p>
      <p className="muted small">ثبت‌شده در {formatDateTime(parseApiDateTime(result.recordedAt))}</p>
      {state.canRecord ? (
        <div className="row">
          <button type="button" className="btn btn-ghost" onClick={onEdit} disabled={busy}>ویرایش نتیجه</button>
          <button type="button" className="btn btn-danger" onClick={onDelete} disabled={busy}>حذف نتیجه</button>
        </div>
      ) : null}
    </div>
  );
}

export function MatchResultPanel({ matchId }: { matchId: number }) {
  const key = proxyPath(`matches/${matchId}/result`);
  const { data, error } = useSWR<MatchResultState>(key, apiFetcher, { shouldRetryOnError: false });

  const [editing, setEditing] = useState(false);
  const [teams, setTeams] = useState<Record<number, TeamChoice>>({});
  const [sets, setSets] = useState<SetRow[]>([{ a: "", b: "" }]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // کاربری که در این بازی نبوده یا بازی هنوز رزرو ندارد، این بخش را نمی‌بیند
  if (error || !data) return null;
  if (!data.result && !data.canRecord) return null;

  const showForm = data.canRecord && (!data.result || editing);

  function startEdit() {
    if (!data?.result) return;
    const next: Record<number, TeamChoice> = {};
    for (const p of data.result.players) next[p.playerProfileId] = p.team === 1 ? "A" : "B";
    setTeams(next);
    setSets(data.result.sets.map((s) => ({ a: String(s.teamA), b: String(s.teamB) })));
    setEditing(true);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const teamA = Object.entries(teams).filter(([, v]) => v === "A").map(([id]) => Number(id));
    const teamB = Object.entries(teams).filter(([, v]) => v === "B").map(([id]) => Number(id));
    if (teamA.length === 0 || teamA.length !== teamB.length) {
      setMessage("بازیکنان هر دو تیم را به‌صورت مساوی انتخاب کنید (۱ نفر یا ۲ نفر در هر تیم).");
      return;
    }
    const filled = sets.filter((s) => s.a !== "" || s.b !== "");
    if (filled.length === 0 || filled.some((s) => s.a === "" || s.b === "")) {
      setMessage("امتیاز هر ست را کامل وارد کنید.");
      return;
    }

    setBusy(true);
    try {
      await apiMutate(`matches/${matchId}/result`, { teamA, teamB, sets: filled.map((s) => ({ teamA: Number(s.a), teamB: Number(s.b) })) }, "PUT");
      await mutate(key);
      await mutate((k) => typeof k === "string" && k.startsWith(proxyPath("profile/stats")));
      setEditing(false);
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setMessage(null);
    try {
      await apiMutate(`matches/${matchId}/result`, undefined, "DELETE");
      await mutate(key);
      await mutate((k) => typeof k === "string" && k.startsWith(proxyPath("profile/stats")));
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel stack-sm" aria-labelledby="result-heading">
      <h2 id="result-heading" className="h3">نتیجه‌ی بازی</h2>
      {message ? <Notice tone="error">{message}</Notice> : null}

      {data.result && !showForm ? <ResultView state={data} onEdit={startEdit} onDelete={remove} busy={busy} /> : null}

      {showForm ? (
        <form className="stack-sm" onSubmit={submit} noValidate>
          <p className="muted small">ثبت نتیجه اختیاری است و فقط توسط سازنده‌ی بازی انجام می‌شود. با ثبت آن، برد و باخت در آمار بازیکنان می‌آید.</p>

          <fieldset className="stack-sm">
            <legend className="b small">تیم هر بازیکن</legend>
            {data.candidates.map((p) => (
              <div key={p.playerProfileId} className="row">
                <span className="grow">{p.name}</span>
                <select aria-label={`تیم ${p.name}`} value={teams[p.playerProfileId] ?? ""} onChange={(e) => setTeams({ ...teams, [p.playerProfileId]: e.target.value as TeamChoice })}>
                  <option value="">شرکت نکرد</option>
                  <option value="A">تیم A</option>
                  <option value="B">تیم B</option>
                </select>
              </div>
            ))}
          </fieldset>

          <fieldset className="stack-sm">
            <legend className="b small">امتیاز ست‌ها (مثلاً ۶-۴، ۷-۵ یا ۷-۶)</legend>
            {sets.map((row, index) => (
              <div key={index} className="row">
                <span className="small">ست {formatCount(index + 1)}</span>
                <input type="number" inputMode="numeric" min={0} max={7} aria-label={`گیم تیم A در ست ${index + 1}`} value={row.a} onChange={(e) => setSets(sets.map((s, i) => (i === index ? { ...s, a: e.target.value } : s)))} style={{ width: 72 }} dir="ltr" />
                <span aria-hidden="true">-</span>
                <input type="number" inputMode="numeric" min={0} max={7} aria-label={`گیم تیم B در ست ${index + 1}`} value={row.b} onChange={(e) => setSets(sets.map((s, i) => (i === index ? { ...s, b: e.target.value } : s)))} style={{ width: 72 }} dir="ltr" />
              </div>
            ))}
            <div className="row">
              {sets.length < MAX_SETS ? <button type="button" className="btn btn-ghost" onClick={() => setSets([...sets, { a: "", b: "" }])}>افزودن ست</button> : null}
              {sets.length > 1 ? <button type="button" className="btn btn-ghost" onClick={() => setSets(sets.slice(0, -1))}>حذف آخرین ست</button> : null}
            </div>
          </fieldset>

          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "در حال ثبت…" : "ثبت نتیجه"}</button>
            {editing ? <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>انصراف</button> : null}
          </div>
        </form>
      ) : null}
    </section>
  );
}
