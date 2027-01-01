"use client";

import { useEffect, useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { USERNAME_MAX_LENGTH, USERNAME_PATTERN, type SocialProfile } from "@/lib/social";

const ME_KEY = proxyPath("social/me");

export function SocialSettingsForm({ mode = "all", onDirtyChange }: { mode?: "all" | "username" | "privacy"; onDirtyChange?: (dirty: boolean) => void }) {
  const { data: me, error, isLoading } = useSWR<SocialProfile>(ME_KEY, apiFetcher);

  const [username, setUsername] = useState<string>("");
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [isSavingPrivacy, setIsSavingPrivacy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (me) { setUsername(me.username?.toLowerCase() ?? ""); setIsPrivate(me.isPrivate); }
  }, [me]);

  const dirty = Boolean(me && username !== (me.username?.toLowerCase() ?? ""));
  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false); }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    function guard(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ""; }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);

  function usernameInvalid(): boolean {
    return !USERNAME_PATTERN.test(username.trim().toLowerCase());
  }

  async function handleUsernameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingUsername) return;
    setFeedback(null);
    if (usernameInvalid()) {
      setFeedback({ tone: "error", text: "نام کاربری فقط حروف انگلیسی، عدد و _ و بین ۳ تا ۳۰ کاراکتر است." });
      return;
    }
    setIsSavingUsername(true);
    try {
      const normalized = username.trim().toLowerCase();
      await apiMutate("social/me/username", { username: normalized }, "PUT");
      setUsername(normalized);
      await Promise.all([mutate(ME_KEY), mutate(proxyPath("profile/overview"))]).catch(() => undefined);
      setFeedback({ tone: "success", text: "نام کاربری ذخیره شد." });
    } catch (saveError) {
      const fields = saveError instanceof ApiError ? Object.values(saveError.details ?? {}).flat().filter((message) => /[\u0600-\u06ff]/.test(message)).join(" ") : "";
      setFeedback({ tone: "error", text: [errorMessage(saveError), fields].filter(Boolean).join(" ") });
    } finally {
      setIsSavingUsername(false);
    }
  }

  async function handlePrivacyToggle(nextValue: boolean) {
    if (isSavingPrivacy) return;
    setFeedback(null);
    const previous = isPrivate;
    setIsPrivate(nextValue);
    setIsSavingPrivacy(true);
    try {
      const result = await apiMutate<{ profileId: number; isPrivate: boolean }>(
        "social/me/privacy",
        { isPrivate: nextValue },
        "PUT",
      );
      setIsPrivate(result.isPrivate);
      await mutate(ME_KEY).catch(() => undefined);
      setFeedback({ tone: "success", text: result.isPrivate ? "پروفایل خصوصی شد." : "پروفایل عمومی شد." });
    } catch (saveError) {
      setIsPrivate(previous);
      const fields = saveError instanceof ApiError ? Object.values(saveError.details ?? {}).flat().filter((message) => /[\u0600-\u06ff]/.test(message)).join(" ") : "";
      setFeedback({ tone: "error", text: [errorMessage(saveError), fields].filter(Boolean).join(" ") });
    } finally {
      setIsSavingPrivacy(false);
    }
  }

  if (isLoading) return <p className="muted">در حال دریافت اطلاعات…</p>;
  if (error || !me) return <Notice tone="error">{errorMessage(error)} <button className="btn btn-ghost" onClick={() => void mutate(ME_KEY)}>تلاش دوباره</button></Notice>;

  return (
    <section className="card profile-theme-card" aria-labelledby="social-settings-title">
      <h2 id="social-settings-title">نام کاربری و حریم خصوصی</h2>
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}

      {mode !== "privacy" && <form className="form-stack" onSubmit={handleUsernameSubmit} noValidate>
        <div className="field"><label htmlFor="pf-username">نام کاربری</label><input id="pf-username" dir="ltr" value={username} maxLength={USERNAME_MAX_LENGTH} onChange={(e) => setUsername(e.target.value.toLowerCase())} aria-describedby="pf-username-hint" required /><span id="pf-username-hint" className="muted small">فقط حروف انگلیسی، عدد و _؛ بین ۳ تا ۳۰ کاراکتر.</span><span className="muted small" dir="ltr">/players/{username || me.profileId}</span><span className="muted small">لینک عمومی فعلی بر اساس شناسه پروفایل است.</span></div>
        <div className="row hub-edit-actions"><button type="submit" className="btn btn-primary" disabled={isSavingUsername || username === (me.username ?? "")}>{isSavingUsername ? "در حال ذخیره…" : "ذخیره نام کاربری"}</button><button type="button" className="btn btn-ghost" disabled={isSavingUsername} onClick={() => { setUsername(me.username?.toLowerCase() ?? ""); setFeedback(null); }}>بازنشانی</button></div>
      </form>}
      {mode !== "username" && <label className="row" htmlFor="pf-private"><input id="pf-private" type="checkbox" checked={isPrivate} disabled={isSavingPrivacy} onChange={(e) => handlePrivacyToggle(e.target.checked)} /><span>پروفایل خصوصی باشد (درخواست پیگیری نیاز است)</span></label>}
    </section>
  );
}
