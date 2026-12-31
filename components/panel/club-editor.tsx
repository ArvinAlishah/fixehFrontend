"use client";

import { useState } from "react";
import { useSWRConfig } from "swr";
import { ClubForm } from "@/components/panel/club-form";
import { ClubStatusBadge } from "@/components/panel/club-status-badge";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";
import { ClubStatus, CLUB_STATUS } from "@/lib/labels";
import { ownerKeys, useManagedClub, useOwnerDashboard } from "@/lib/owner-hooks";

const SUBMITTABLE_CLUB_STATUSES: number[] = [ClubStatus.Draft, ClubStatus.Rejected];

type Feedback = { tone: "success" | "error"; text: string };

export function ClubEditor() {
  const { mutate } = useSWRConfig();
  const { data: dashboard, error: dashboardError, isLoading: isDashboardLoading } = useOwnerDashboard();
  const clubId = dashboard?.clubId ?? null;
  const { data: club, error: clubError, isLoading: isClubLoading } = useManagedClub(clubId);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isSubmittingForReview, setIsSubmittingForReview] = useState(false);

  if (dashboardError) return <Notice tone="error">{errorMessage(dashboardError)}</Notice>;
  if (isDashboardLoading || (clubId !== null && isClubLoading)) {
    return <p className="muted" role="status">در حال دریافت اطلاعات…</p>;
  }

  const refreshClub = async () => {
    await mutate(ownerKeys.dashboard);
    if (clubId !== null) await mutate(ownerKeys.club(clubId));
  };

  const handleSaved = async (text: string) => {
    await refreshClub();
    setFeedback({ tone: "success", text });
  };

  const submitForReview = async () => {
    if (clubId === null) return;
    setIsSubmittingForReview(true);
    setFeedback(null);
    try {
      await apiMutate(`clubs/${clubId}/submit`);
      await refreshClub();
      setFeedback({ tone: "success", text: "باشگاه برای بررسی مدیریت ارسال شد." });
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setIsSubmittingForReview(false);
    }
  };

  const canSubmitForReview = club !== undefined && SUBMITTABLE_CLUB_STATUSES.includes(club.status);
  const statusHint = club ? CLUB_STATUS[club.status]?.hint : undefined;

  return (
    <div className="stack">
      <div className="panel-head">
        <ClubStatusBadge status={club?.status ?? null} />
        {canSubmitForReview ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={submitForReview}
            disabled={isSubmittingForReview}
          >
            {isSubmittingForReview ? "در حال ارسال…" : "ارسال برای بررسی"}
          </button>
        ) : null}
      </div>

      {statusHint ? <Notice tone="info">{statusHint}</Notice> : null}
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      {clubError ? <Notice tone="error">{errorMessage(clubError)}</Notice> : null}

      <ClubForm key={club?.id ?? "new"} club={club ?? null} onSaved={handleSaved} />
    </div>
  );
}
