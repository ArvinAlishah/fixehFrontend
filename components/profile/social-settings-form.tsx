"use client";

import { useEffect, useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { USERNAME_MAX_LENGTH, USERNAME_PATTERN, type SocialProfile } from "@/lib/social";

const ME_KEY = proxyPath("social/me");

export function SocialSettingsForm() {
  const { data: me, error, isLoading } = useSWR<SocialProfile>(ME_KEY, apiFetcher);

  const [username, setUsername] = useState<string>("");
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [isSavingPrivacy, setIsSavingPrivacy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  // مقدار اولیه‌ی فرم یک‌بار از پاسخ سرور گرفته می‌شود
  useEffect(() => {
    if (me && username === "") setUsername(me.username ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  function usernameInvalid(): boolean {
    return !USERNAME_PATTERN.test(username);
  }

  async function handleUsernameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    if (usernameInvalid()) {
      setFeedback({ tone: "error", text: "نام کاربری فقط حروف انگلیسی، عدد و _ و بین ۳ تا ۳۰ کاراکتر است." });
      return;
    }
    setIsSavingUsername(true);
    try {
      await apiMutate("social/me/username", { username }, "PUT");
      await mutate(ME_KEY).catch(() => undefined);
      setFeedback({ tone: "success", text: "نام کاربری ذخیره شد." });
    } catch (saveError) {
      setFeedback({ tone: "error", text: errorMessage(saveError) });
    } finally {
      setIsSavingUsername(false);
    }
  }

  async function handlePrivacyToggle(nextValue: boolean) {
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
      setFeedback({ tone: "error", text: errorMessage(saveError) });
    } finally {
      setIsSavingPrivacy(false);
    }
  }

  if (isLoading) return <p className="muted">در حال دریافت اطلاعات…</p>;
  if (error || !me) return <Notice tone="error">{errorMessage(error)}</Notice>;

  return (
    <section className="card profile-theme-card" aria-labelledby="social-settings-title">
      <h2 id="social-settings-title">نام کاربری و حریم خصوصی</h2>
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}

      <form className="form-stack" onSubmit={handleUsernameSubmit} noValidate>
        <div className="field">
          <label htmlFor="pf-username">نام کاربری</label>
          <input
            id="pf-username"
            dir="ltr"
            value={username}
            maxLength={USERNAME_MAX_LENGTH}
            onChange={(e) => setUsername(e.target.value)}
            aria-describedby="pf-username-hint"
            required
          />
          <span id="pf-username-hint" className="muted small">
            فقط حروف انگلیسی، عدد و _؛ بین ۳ تا ۳۰ کاراکتر. آدرس پروفایل شما: /players/{me.profileId}
          </span>
        </div>
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={isSavingUsername || username === (me.username ?? "")}>
            {isSavingUsername ? "در حال ذخیره…" : "ذخیره نام کاربری"}
          </button>
        </div>
      </form>

      <label className="row" htmlFor="pf-private">
        <input
          id="pf-private"
          type="checkbox"
          checked={isPrivate}
          disabled={isSavingPrivacy}
          onChange={(e) => handlePrivacyToggle(e.target.checked)}
        />
        <span>پروفایل خصوصی باشد (درخواست پیگیری نیاز است)</span>
      </label>
    </section>
  );
}
