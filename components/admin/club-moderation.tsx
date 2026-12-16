"use client";

import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { ClubStatusBadge } from "@/components/panel/club-status-badge";
import { CLUB_STATUS_CODE, type AdminFeedback, parsePositiveInt } from "@/lib/admin";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { FeaturedToggle } from "@/components/admin/panel/featured-toggle";
import type { ClubDetail } from "@/lib/types";

type ModerationAction = "approve" | "reject" | "suspend";

const ACTION_LABEL: Record<ModerationAction, string> = {
  approve: "تأیید باشگاه",
  reject: "رد باشگاه",
  suspend: "تعلیق باشگاه",
};

const ACTION_SUCCESS: Record<ModerationAction, string> = {
  approve: "باشگاه تأیید شد.",
  reject: "باشگاه رد شد.",
  suspend: "باشگاه تعلیق شد.",
};

function availableActions(status: number): ModerationAction[] {
  if (status === CLUB_STATUS_CODE.PendingReview) return ["approve", "reject"];
  if (status === CLUB_STATUS_CODE.Suspended) return ["approve"];
  if (status === CLUB_STATUS_CODE.Approved) return ["suspend"];
  return [];
}

export function ClubModeration() {
  const [clubIdInput, setClubIdInput] = useState("");
  const [reason, setReason] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [feedback, setFeedback] = useState<AdminFeedback | null>(null);

  const clubId = parsePositiveInt(clubIdInput);
  const {
    data: club,
    error,
    isLoading,
    mutate,
  } = useSWR<ClubDetail>(clubId === null ? null : proxyPath(`clubs/${clubId}`), apiFetcher);

  const runAction = async (action: ModerationAction) => {
    if (clubId === null) return;
    const reasonText = reason.trim();
    if (action !== "approve" && reasonText === "") {
      setFeedback({ tone: "error", text: "برای رد یا تعلیق باشگاه، دلیل آن را وارد کنید." });
      return;
    }

    setIsPending(true);
    setFeedback(null);
    try {
      await apiMutate(`clubs/${clubId}/${action}`, action === "approve" ? undefined : { reason: reasonText });
      await mutate();
      setReason("");
      setFeedback({ tone: "success", text: ACTION_SUCCESS[action] });
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setIsPending(false);
    }
  };

  const actions = club ? availableActions(club.status) : [];

  return (
    <div className="admin-club-lookup">
      <div className="field">
        <label htmlFor="admin-club-id">شناسه باشگاه</label>
        <input
          id="admin-club-id"
          className="admin-input"
          type="number"
          inputMode="numeric"
          min={1}
          dir="ltr"
          value={clubIdInput}
          onChange={(event) => setClubIdInput(event.target.value)}
        />
      </div>

      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
      {isLoading ? <p className="admin-empty" role="status">در حال دریافت باشگاه…</p> : null}

      {club ? (
        <div className="admin-row">
          <div className="admin-row-main">
            <h2 className="admin-row-title">{club.name}</h2>
            <p className="admin-row-meta">{club.cityName}</p>
            <div>
              <ClubStatusBadge status={club.status} />
            </div>
          </div>

          {actions.length > 0 ? (
            <div className="admin-reject-form">
              <div className="field">
                <label htmlFor="admin-club-reason">دلیل (برای رد و تعلیق الزامی است)</label>
                <textarea
                  id="admin-club-reason"
                  className="admin-textarea"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </div>
              <div className="admin-row-actions">
                {actions.map((action) => (
                  <button
                    key={action}
                    type="button"
                    className={action === "approve" ? "btn btn-primary" : "btn btn-danger"}
                    onClick={() => runAction(action)}
                    disabled={isPending}
                  >
                    {ACTION_LABEL[action]}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="admin-row-meta">برای این وضعیت اقدامی در دسترس نیست.</p>
          )}

          {/* نشان «ویژه» باشگاه؛ در صفحه‌ی اول سایت دیده می‌شود */}
          <div className="admin-reject-form">
            <p className="admin-row-meta">باشگاه‌های ویژه در صفحه‌ی اول سایت برجسته می‌شوند.</p>
            <FeaturedToggle kind="club" id={club.id} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
