"use client";

import { useState } from "react";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import type { FollowStatus } from "@/lib/social";

type FollowControlsProps = {
  profileId: number;
  initial: FollowStatus;
};

// طبق SocialController: پیگیری = PUT profiles/{id}/follow (سرور خودش برای حساب خصوصی درخواست ثبت می‌کند)
// لغو پیگیری = DELETE همان مسیر، لغو درخواستِ در انتظار = DELETE profiles/{id}/follow/request
export function FollowControls({ profileId, initial }: FollowControlsProps) {
  const [status, setStatus] = useState<FollowStatus>(initial);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: "follow" | "unfollow" | "cancelRequest") {
    setIsBusy(true);
    setError(null);
    const previous = status;
    try {
      if (action === "follow") {
        await apiMutate(`social/profiles/${profileId}/follow`, undefined, "PUT");
        // پاسخ بدنه ندارد؛ وضعیت دقیق (فالو یا درخواست) با refresh دکمه از سرور گرفته می‌شود
        const fresh = await fetchStatus(profileId);
        setStatus(fresh);
      } else if (action === "unfollow") {
        await apiMutate(`social/profiles/${profileId}/follow`, undefined, "DELETE");
        setStatus({ isFollowing: false, hasPendingRequest: false });
      } else {
        await apiMutate(`social/profiles/${profileId}/follow/request`, undefined, "DELETE");
        setStatus({ isFollowing: false, hasPendingRequest: false });
      }
    } catch (caught) {
      setStatus(previous);
      setError(errorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  }

  let button: React.ReactNode;
  if (status.isFollowing) {
    button = (
      <button type="button" className="btn btn-ghost" disabled={isBusy} onClick={() => run("unfollow")}>
        {isBusy ? "…" : "لغو پیگیری"}
      </button>
    );
  } else if (status.hasPendingRequest) {
    button = (
      <button type="button" className="btn btn-ghost" disabled={isBusy} onClick={() => run("cancelRequest")}>
        {isBusy ? "…" : "لغو درخواست"}
      </button>
    );
  } else {
    button = (
      <button type="button" className="btn btn-primary" disabled={isBusy} onClick={() => run("follow")}>
        {isBusy ? "…" : "پیگیری"}
      </button>
    );
  }

  return (
    <div className="stack-sm">
      {button}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  );
}

async function fetchStatus(profileId: number): Promise<FollowStatus> {
  return apiFetcher<FollowStatus>(proxyPath(`social/profiles/${profileId}/follow/status`));
}
