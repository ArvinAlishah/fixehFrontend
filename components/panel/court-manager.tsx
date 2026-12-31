"use client";

import Link from "next/link";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { CourtForm } from "@/components/panel/court-form";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import { ownerKeys, useClubCourts, useOwnerDashboard } from "@/lib/owner-hooks";
import type { CourtManage } from "@/lib/types";

type Feedback = { tone: "success" | "error"; text: string };
type EditorState = CourtManage | "new" | null;

export function CourtManager() {
  const { mutate } = useSWRConfig();
  const { data: dashboard, error: dashboardError, isLoading: isDashboardLoading } = useOwnerDashboard();
  const clubId = dashboard?.clubId ?? null;
  const { data: courts, error: courtsError, isLoading: isCourtsLoading, mutate: mutateCourts } =
    useClubCourts(clubId);
  const [editor, setEditor] = useState<EditorState>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  if (dashboardError) return <Notice tone="error">{errorMessage(dashboardError)}</Notice>;
  if (isDashboardLoading) return <p className="muted" role="status">در حال دریافت اطلاعات…</p>;

  if (clubId === null) {
    return (
      <div className="empty-state stack-sm">
        <h2 className="h4">ابتدا باشگاه خود را ثبت کنید</h2>
        <p className="muted">زمین‌ها پس از ثبت باشگاه اضافه می‌شوند.</p>
        <div>
          <Link className="btn btn-primary" href="/panel/club">
            ثبت باشگاه
          </Link>
        </div>
      </div>
    );
  }

  const refreshCourts = async () => {
    await Promise.all([mutateCourts(), mutate(ownerKeys.dashboard)]);
  };

  const handleSaved = async (text: string) => {
    setEditor(null);
    setFeedback({ tone: "success", text });
    await refreshCourts();
  };

  const deleteCourt = async (court: CourtManage) => {
    if (!window.confirm(`زمین «${court.name}» حذف شود؟`)) return;
    setDeletingId(court.id);
    setFeedback(null);
    try {
      await apiMutate(`clubs/${clubId}/courts/${court.id}`, undefined, "DELETE");
      await refreshCourts();
      setFeedback({ tone: "success", text: `زمین «${court.name}» حذف شد.` });
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="stack">
      <div className="panel-head">
        <p className="muted">{courts ? `${formatCount(courts.length)} زمین ثبت شده` : ""}</p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setEditor("new")}
          disabled={editor !== null}
        >
          افزودن زمین
        </button>
      </div>

      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      {courtsError ? <Notice tone="error">{errorMessage(courtsError)}</Notice> : null}
      {isCourtsLoading ? <p className="muted" role="status">در حال دریافت زمین‌ها…</p> : null}

      {editor !== null ? (
        <CourtForm
          key={editor === "new" ? "new" : editor.id}
          clubId={clubId}
          court={editor === "new" ? null : editor}
          onSaved={handleSaved}
          onCancel={() => setEditor(null)}
        />
      ) : null}

      {courts && courts.length === 0 && editor === null ? (
        <div className="empty-state">
          <p className="muted">هنوز زمینی ثبت نکرده‌اید.</p>
        </div>
      ) : null}

      {courts && courts.length > 0 ? (
        <ul className="court-list">
          {courts.map((court) => {
            const cover = resolveMediaUrl(court.images[0]?.imageUrl);
            return (
              <li key={court.id} className="court-row">
                <div className="court-row-side">
                  {cover ? (
                    <img className="court-thumb" src={cover} alt={court.name} loading="lazy" />
                  ) : (
                    <span className="court-thumb" aria-hidden="true" />
                  )}
                  <div className="stack-sm">
                    <strong>{court.name}</strong>
                    <span className="muted small">
                      {court.sportName || "ورزش"} · {court.isIndoor ? "سرپوشیده" : "روباز"}
                    </span>
                    <span className="price">
                      {formatPrice(court.hourlyRate)} <span className="muted small">در ساعت</span>
                    </span>
                    {court.features.length > 0 ? (
                      <ul className="chips">
                        {court.features.map((feature) => (
                          <li key={feature} className="chip">
                            {feature}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
                <div className="booking-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setEditor(court)}
                    disabled={editor !== null}
                  >
                    ویرایش
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => deleteCourt(court)}
                    disabled={deletingId === court.id}
                  >
                    حذف
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
