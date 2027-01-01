"use client";

import { useMemo, useState, type CSSProperties } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { resolveMediaUrl } from "@/lib/format";
import type { FriendDto } from "@/lib/friends";
import { useIsMobile } from "@/lib/use-media-query";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { LightningIcon } from "./icons";
import { ModalShell } from "./modal-shell";

type SkillFilter = "all" | 1 | 2 | 3 | 4 | 5;

const SKILL_FILTERS: { value: SkillFilter; label: string }[] = [
  { value: "all", label: "همه سطوح" },
  { value: 1, label: "مبتدی" },
  { value: 2, label: "متوسط" },
  { value: 3, label: "متوسط رو به بالا" },
  { value: 4, label: "پیشرفته" },
  { value: 5, label: "حرفه‌ای" },
];

function skillLabel(level: number | null): string {
  switch (level) {
    case 1:
      return "مبتدی";
    case 2:
      return "متوسط";
    case 3:
      return "متوسط رو به بالا";
    case 4:
      return "پیشرفته";
    case 5:
      return "حرفه‌ای";
    default:
      return "سطح نامشخص";
  }
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "؟";
  return words.slice(0, 2).map((word) => word[0]).join("");
}

export function FixshoModal({
  isSignedIn,
  onClose,
}: {
  isSignedIn: boolean;
  onClose: () => void;
}) {
  const [skill, setSkill] = useState<SkillFilter>("all");
  const isMobile = useIsMobile();
  const { data, error, isLoading, mutate } = useSWR<FriendDto[]>(
    isSignedIn ? proxyPath("friends") : null,
    apiFetcher,
    { shouldRetryOnError: false },
  );

  const friends = data ?? [];
  const filteredFriends = useMemo(
    () =>
      skill === "all"
        ? friends
        : friends.filter((friend) => friend.skillLevel === skill),
    [friends, skill],
  );

  const body = (
    <>
      {isMobile ? (
        <div className="fx-fixsho-sheet-intro">
          <span className="fx-fixsho-mark" aria-hidden="true">
            <LightningIcon size={22} />
          </span>
          <p className="fx-modal-subtitle fx-fixsho-subtitle">
            هم‌بازی هم‌سطح خودت را از میان دوستانت پیدا کن
          </p>
        </div>
      ) : (
        <header className="fx-modal-head fx-fixsho-head">
          <span className="fx-fixsho-mark" aria-hidden="true">
            <LightningIcon size={24} />
          </span>
          <div>
            <h2 id="fixsho-modal-title" className="fx-modal-title">
              فیکس‌شو
            </h2>
            <p className="fx-modal-subtitle fx-fixsho-subtitle">
              هم‌بازی هم‌سطح خودت را از میان دوستانت پیدا کن
            </p>
          </div>
        </header>
      )}

      {isSignedIn ? (
        <>
          <div className="fx-skill-chips" role="group" aria-label="فیلتر سطح بازی">
            {SKILL_FILTERS.map((filter) => (
              <button
                key={String(filter.value)}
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
            این فهرست از دوستان ثبت‌شده در حساب شما دریافت می‌شود؛ سطح بازی فقط در صورت ثبت‌شدن نمایش داده می‌شود.
          </p>

          {isLoading ? (
            <div className="fx-player-list" aria-busy="true" aria-label="در حال دریافت دوستان">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="fx-player-card fx-player-skeleton">
                  <span className="fx-skeleton fx-player-avatar-skeleton" />
                  <div className="fx-player-skeleton-lines">
                    <span className="fx-skeleton fx-skeleton-line" />
                    <span className="fx-skeleton fx-skeleton-line short" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="fx-modal-state" role="alert">
              <p>دریافت فهرست دوستان ناموفق بود.</p>
              <button type="button" className="fx-state-action" onClick={() => void mutate()}>
                تلاش دوباره
              </button>
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="fx-modal-state">
              <p>
                {friends.length === 0
                  ? "هنوز دوستی در فهرست شما ثبت نشده است."
                  : "دوستی با این سطح بازی پیدا نشد. سطح دیگری را انتخاب کنید."}
              </p>
              {friends.length > 0 && skill !== "all" ? (
                <button type="button" className="fx-state-action" onClick={() => setSkill("all")}>
                  نمایش همه سطوح
                </button>
              ) : null}
            </div>
          ) : (
            <ul className="fx-player-list">
              {filteredFriends.map((friend) => {
                const hue = (friend.playerProfileId * 47) % 360;
                const avatarUrl = resolveMediaUrl(friend.avatarUrl);
                return (
                  <li key={friend.playerProfileId} className="fx-player-card">
                    <span
                      className="fx-player-avatar"
                      style={{ "--avatar-hue": String(hue) } as CSSProperties}
                      aria-hidden="true"
                    >
                      {avatarUrl ? <img src={avatarUrl} alt="" /> : initialsOf(friend.name)}
                    </span>
                    <div className="fx-player-info">
                      <div className="fx-player-top">
                        <h3 className="fx-player-name">{friend.name}</h3>
                        <span className="fx-skill-badge">{skillLabel(friend.skillLevel)}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <div className="fx-modal-state">
          <p>برای مشاهده دوستان و پیدا کردن هم‌بازی، ابتدا وارد حساب خود شوید.</p>
        </div>
      )}
    </>
  );

  if (isMobile) {
    return (
      <BottomSheet open onClose={onClose} title="فیکس‌شو">
        <div className="fx-modal-body fx-fixsho-sheet-body">{body}</div>
      </BottomSheet>
    );
  }

  return (
    <ModalShell titleId="fixsho-modal-title" onClose={onClose} className="fx-fixsho-modal">
      <div className="fx-modal-body">{body}</div>
    </ModalShell>
  );
}
