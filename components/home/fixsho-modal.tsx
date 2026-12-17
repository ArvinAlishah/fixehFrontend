"use client";

import { useMemo, useState, type CSSProperties } from "react";
import useSWR from "swr";
import { useToast } from "@/components/toast/toast-provider";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatRating } from "@/lib/format";
import type { Paged } from "@/lib/types";
import {
  SKILL_FILTERS,
  cityNameFromId,
  playerFallback,
  skillCategory,
  skillLabel,
  type SkillFilter,
} from "./fixsho-fixtures";
import { LightningIcon } from "./icons";
import { ModalShell } from "./modal-shell";

type FixshoPlayer = {
  playerProfileId: number;
  name: string;
  avatarUrl: string | null;
  skillLevel: number | null;
  ratingAverage: number;
  ratingCount: number;
  cityId: number | null;
};

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "؟";
  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
}

export function FixshoModal({
  isSignedIn,
  onClose,
}: {
  isSignedIn: boolean;
  onClose: () => void;
}) {
  const [skill, setSkill] = useState<SkillFilter>("all");
  const [pendingId, setPendingId] = useState<number | null>(null);
  const { success, error: toastError } = useToast();

  const { data, error, isLoading, mutate } = useSWR<Paged<FixshoPlayer>>(
    proxyPath("players?page=1&pageSize=20"),
    apiFetcher,
    { shouldRetryOnError: false },
  );

  const players = data?.items ?? [];
  const filteredPlayers = useMemo(
    () =>
      skill === "all"
        ? players
        : players.filter((player) => skillCategory(player.skillLevel) === skill),
    [players, skill],
  );

  async function handleInvite(player: FixshoPlayer) {
    if (!isSignedIn) {
      toastError("برای دعوت به بازی ابتدا وارد حساب خود شوید.");
      return;
    }
    if (pendingId !== null) return;
    setPendingId(player.playerProfileId);
    try {
      await apiMutate("friends/requests", { playerProfileId: player.playerProfileId });
      success(`درخواست بازی برای ${player.name} ارسال شد.`);
    } catch (inviteError) {
      if (inviteError instanceof ApiError && inviteError.status === 401) {
        toastError("برای دعوت به بازی ابتدا وارد حساب خود شوید.");
      } else {
        toastError(errorMessage(inviteError));
      }
    } finally {
      setPendingId(null);
    }
  }

  return (
    <ModalShell titleId="fixsho-modal-title" onClose={onClose} className="fx-fixsho-modal">
      <header className="fx-modal-head fx-fixsho-head">
        <span className="fx-fixsho-mark" aria-hidden="true">
          <LightningIcon size={24} />
        </span>
        <div>
          <h2 id="fixsho-modal-title" className="fx-modal-title">
            فیکس‌شو
          </h2>
          <p className="fx-modal-subtitle fx-fixsho-subtitle">
            هم‌بازی هم‌سطح خودت را بر اساس امتیاز منصف‌بازی پیدا کن
          </p>
        </div>
      </header>

      <div className="fx-modal-body">
        <div className="fx-skill-chips" role="group" aria-label="فیلتر سطح بازیکن">
          {SKILL_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className="fx-filter-chip"
              aria-pressed={skill === filter.value}
              onClick={() => setSkill(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <p id="fixsho-data-note" className="fx-fixsho-note">
          نام، شهر و سطح بازی از API بازیکنان خوانده می‌شود. امتیاز منصف‌بازی، نرخ برد و ساعت ترجیحی دادهٔ نمونه‌اند.
        </p>

        {isLoading ? (
          <div className="fx-player-list" aria-busy="true" aria-label="در حال دریافت بازیکنان">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="fx-player-card fx-player-skeleton">
                <span className="fx-skeleton fx-player-avatar-skeleton" />
                <div className="fx-player-skeleton-lines">
                  <span className="fx-skeleton fx-skeleton-line" />
                  <span className="fx-skeleton fx-skeleton-line short" />
                  <span className="fx-skeleton fx-skeleton-line" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="fx-modal-state" role="alert">
            <p>دریافت فهرست بازیکنان ناموفق بود.</p>
            <button type="button" className="fx-state-action" onClick={() => void mutate()}>
              تلاش دوباره
            </button>
          </div>
        ) : filteredPlayers.length === 0 ? (
          <div className="fx-modal-state">
            <p>
              {players.length === 0
                ? "هنوز بازیکنی برای پیشنهاد وجود ندارد."
                : "برای این سطح بازیکنی پیدا نشد. سطح دیگری را امتحان کنید."}
            </p>
            {players.length > 0 && skill !== "all" ? (
              <button type="button" className="fx-state-action" onClick={() => setSkill("all")}>
                نمایش همه سطوح
              </button>
            ) : null}
          </div>
        ) : (
          <ul className="fx-player-list">
            {filteredPlayers.map((player) => {
              const fallback = playerFallback(player.playerProfileId, player.name);
              const hue = (player.playerProfileId * 47) % 360;
              const pending = pendingId === player.playerProfileId;
              return (
                <li key={player.playerProfileId} className="fx-player-card">
                  <span
                    className="fx-player-avatar"
                    style={{ "--avatar-hue": String(hue) } as CSSProperties}
                    aria-hidden="true"
                  >
                    {initialsOf(player.name)}
                  </span>
                  <div className="fx-player-info">
                    <div className="fx-player-top">
                      <h3 className="fx-player-name">{player.name}</h3>
                      <span className="fx-skill-badge">{skillLabel(player.skillLevel)}</span>
                    </div>
                    <p className="fx-player-city">{cityNameFromId(player.cityId)}</p>
                    <dl className="fx-player-stats" aria-describedby="fixsho-data-note">
                      <div>
                        <dt>
                          منصف‌بازی ★ <span className="fx-sample-tag">نمونه</span>
                        </dt>
                        <dd>{formatRating(fallback.fairPlay)}</dd>
                      </div>
                      <div>
                        <dt>
                          نرخ برد <span className="fx-sample-tag">نمونه</span>
                        </dt>
                        <dd>{new Intl.NumberFormat("fa-IR").format(fallback.winRate)}٪</dd>
                      </div>
                      <div>
                        <dt>
                          ساعت ترجیحی <span className="fx-sample-tag">نمونه</span>
                        </dt>
                        <dd>{fallback.preferredTime}</dd>
                      </div>
                    </dl>
                  </div>
                  <button
                    type="button"
                    className="fx-invite-btn"
                    disabled={pendingId !== null}
                    onClick={() => void handleInvite(player)}
                  >
                    {pending ? "در حال ارسال…" : "دعوت به بازی"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ModalShell>
  );
}
