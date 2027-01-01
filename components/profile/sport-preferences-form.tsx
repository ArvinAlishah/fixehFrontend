"use client";

import { useEffect, useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { apiMutate } from "@/lib/fetcher";
import { ApiError, errorMessage } from "@/lib/errors";
import { attributeLabel, attributeValueLabel, fetchList, overviewKey, sportLabel, sportsKey, sportsSchemaKey, type SportPreference, type SportSchema } from "@/lib/profile-hub";
import { Notice } from "@/components/notice";
import { HubError, HubSkeleton } from "./hub-sections";

export function SportPreferencesForm({ onDirtyChange }: { onDirtyChange?: (dirty: boolean) => void }) {
  const saved = useSWR(sportsKey, fetchList<SportPreference>);
  const schema = useSWR(sportsSchemaKey, fetchList<SportSchema>);
  const [draft, setDraft] = useState<SportPreference[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  useEffect(() => { if (saved.data) setDraft(saved.data); }, [saved.data]);
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(saved.data);
  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false); }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  function update(id: number, changes: Partial<SportPreference>) { setDraft((current) => current?.map((item) => item.sportId === id ? { ...item, ...changes } : item) ?? null); }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || saving) return;
    if (draft.length > 50) { setFeedback({ tone: "error", text: "حداکثر ۵۰ ورزش را انتخاب کنید." }); return; }
    setSaving(true); setFeedback(null); setFields({});
    try {
      await apiMutate("profile/sports", { sports: draft.map(({ sportId, skillLevel, attributes }) => ({ sportId, ...(skillLevel == null ? {} : { skillLevel }), attributes })) }, "PUT");
      await Promise.all([mutate(sportsKey), mutate(overviewKey)]);
      setFeedback({ tone: "success", text: "ورزش‌های شما ذخیره شد." });
    } catch (error) {
      setFeedback({ tone: "error", text: errorMessage(error) });
      if (error instanceof ApiError) setFields(error.details ?? {});
    } finally { setSaving(false); }
  }
  if (saved.isLoading || schema.isLoading || (!draft && !saved.error)) return <HubSkeleton />;
  if (saved.error || schema.error) return <HubError error={saved.error || schema.error} retry={() => { void saved.mutate(); void schema.mutate(); }} />;
  return <form className="form-stack" onSubmit={submit}>
    <h2>ورزش‌های من</h2><p className="muted">ورزش‌ها و ویژگی‌های اختیاری مربوط به هر ورزش را انتخاب کنید.</p>
    {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
    {Object.keys(fields).length > 0 && <Notice tone="error"><ul>{Object.entries(fields).map(([key, messages]) => <li key={key}>اطلاعات یکی از ورزش‌ها معتبر نیست. {messages.filter((message) => /[\u0600-\u06ff]/.test(message)).join(" ")}</li>)}</ul></Notice>}
    <fieldset className="hub-sports-fieldset" disabled={saving}>
      <legend>انتخاب ورزش</legend>
      {schema.data?.map((sport) => {
        const selected = draft?.find((item) => item.sportId === sport.id);
        const label = sportLabel(sport);
        return <div className="hub-sport-editor" key={sport.id}>
          <label className="row"><input type="checkbox" checked={Boolean(selected)} onChange={(event) => setDraft((current) => event.target.checked ? [...(current ?? []), { sportId: sport.id, name: sport.name, slug: sport.slug, skillLevel: null, attributes: {} }] : current?.filter((item) => item.sportId !== sport.id) ?? [])} />{label}</label>
          {selected && <details className="form-stack"><summary>ویژگی‌های اختیاری {label}</summary>
            <label className="field">سطح مهارت در {label}<select value={selected.skillLevel ?? ""} onChange={(event) => update(sport.id, { skillLevel: event.target.value ? Number(event.target.value) : null })}><option value="">مشخص نشده</option>{["مبتدی", "متوسط", "متوسط رو به بالا", "پیشرفته", "حرفه‌ای"].map((level, index) => <option value={index + 1} key={level}>{level}</option>)}</select></label>
            {sport.attributes.map((attribute, index) => <label className="field" key={attribute.key}>{attributeLabel(attribute, index)}<select value={selected.attributes[attribute.key] ?? ""} onChange={(event) => { const attributes = { ...selected.attributes }; if (event.target.value) attributes[attribute.key] = event.target.value; else delete attributes[attribute.key]; update(sport.id, { attributes }); }}><option value="">مشخص نشده</option>{attribute.allowedValues.map((value, valueIndex) => <option value={value} key={value}>{attributeValueLabel(value, valueIndex)}</option>)}</select></label>)}
          </details>}
        </div>;
      })}
    </fieldset>
    <div className="row"><button className="btn btn-primary" disabled={saving || !dirty}>{saving ? "در حال ذخیره…" : "ذخیره ورزش‌ها"}</button><button className="btn btn-ghost" type="button" disabled={saving} onClick={() => { setDraft(saved.data ?? []); setFeedback(null); setFields({}); }}>بازنشانی</button></div>
  </form>;
}
