"use client";

import { mutate as globalMutate } from "swr";
import { Notice } from "@/components/notice";
import { proxyPath } from "@/lib/fetcher";
import { socialPostsPath, type SocialProfile } from "@/lib/social";
import { FollowControls } from "@/components/social/follow-controls";
import { FollowList } from "@/components/social/follow-list";
import { PostComposer } from "@/components/social/post-composer";
import { PostFeed } from "@/components/social/post-feed";

type PlayerSocialSectionProps = {
  profileId: number;
  /** شناسه‌ی پروفایل اجتماعی بازدیدکننده؛ null یعنی مهمان */
  viewerProfileId: number | null;
  social: SocialProfile | null;
};

// بخش اجتماعی پروفایل: پیگیری و خوراک پست‌ها فقط برای بازدیدکننده‌ی واردشده
// مهمان هیچ درخواست social نمی‌زند (بدون 401) و فقط آمار عمومی را می‌بیند
export function PlayerSocialSection({ profileId, viewerProfileId, social }: PlayerSocialSectionProps) {
  if (viewerProfileId && !social) return <p className="muted">اطلاعات اجتماعی در دسترس نیست؛ ممکن است پروفایل خصوصی باشد یا سرویس موقتاً پاسخ ندهد.</p>;
  if (!viewerProfileId || !social) {
    return (
      <p className="muted small">
        برای دیدن پست‌ها و پیگیری این بازیکن، <a href="/login">وارد شوید</a>.
      </p>
    );
  }

  const isOwner = viewerProfileId === profileId;
  const locked = social.isPrivate && social.followersCount == null;
  const postsKey = proxyPath(socialPostsPath(profileId, 1));

  function onPostCreated() {
    void globalMutate(postsKey);
  }

  return (
    <div className="stack-md">
      {!isOwner ? <FollowControls profileId={profileId} initial={{ isFollowing: social.isFollowing, hasPendingRequest: false }} /> : null}

      {locked ? (
        <section className="hub-message" aria-label="پروفایل خصوصی"><p>این پروفایل خصوصی است؛ پس از تأیید درخواست پیگیری، پست‌ها دیده می‌شود.</p><dl><div><dt>دنبال‌کنندگان</dt><dd>—</dd></div><div><dt>دنبال‌شوندگان</dt><dd>—</dd></div><div><dt>پست‌ها</dt><dd>—</dd></div></dl></section>
      ) : (
        <>
          {isOwner ? <PostComposer onCreated={onPostCreated} /> : null}
          <PostFeed profileId={profileId} />
          <div className="stack-sm">
            <FollowList profileId={profileId} kind="followers" />
            <FollowList profileId={profileId} kind="following" />
          </div>
        </>
      )}
    </div>
  );
}
