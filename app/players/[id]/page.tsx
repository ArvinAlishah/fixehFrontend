import { notFound } from "next/navigation";
import Link from "next/link";
import { cookies } from "next/headers";
import { BlockButton } from "@/components/friends/block-button";
import { ShareProfileButton } from "@/components/player/share-profile-button";
import { PlayerStatsCard } from "@/components/profile/player-stats-card";
import { PlayerSocialSection } from "@/components/social/player-social-section";
import { UserAvatar } from "@/components/ui/user-avatar";
import { fetchPublic, forwardToApi } from "@/lib/api";
import { AUTH_COOKIE_NAME } from "@/lib/config";
import { SKILL_OPTIONS, type Profile } from "@/lib/profile";
import type { SocialProfile } from "@/lib/social";
import { isSignedIn } from "@/lib/session";
import "@/components/player/player-public.css";

type Player = {
  playerProfileId: number;
  name: string;
  // avatarUrl روی GET /players/{id} فعلاً تأییدنشده است (قرارداد B1 پاسخ را فقط آماری می‌داند)؛ اگر بک‌اند نفرستد، UserAvatar به حرف اول نام برمی‌گردد
  avatarUrl?: string | null;
  skillLevel: number | null;
  ratingAverage: number;
  ratingCount: number;
  matchesPlayed: number;
};

type ViewerState = { isOwner: boolean; canBlock: boolean };

function skillLabel(value: number | null): string | null {
  return SKILL_OPTIONS.find((option) => option.value === value)?.label ?? null;
}

// بررسی مالکیت فقط برای بازدیدکننده‌ی واردشده انجام می‌شود؛ مهمان هرگز درخواست profile نمی‌زند (بدون خطای 401)
async function resolveViewer(playerProfileId: number): Promise<ViewerState> {
  if (!(await isSignedIn())) return { isOwner: false, canBlock: false };
  const sessionToken = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!sessionToken) return { isOwner: false, canBlock: false };
  const response = await forwardToApi("profile", {
    cache: "no-store",
    headers: { Cookie: `${AUTH_COOKIE_NAME}=${sessionToken}` },
  });
  // fail-closed: کوکی منقضی، خطای 503 یا هر پاسخ ناموفق هر دو پرچم را خاموش می‌کند تا BlockButton اشتباهی دیده نشود
  if (!response.ok) return { isOwner: false, canBlock: false };
  try {
    const profile = (await response.json()) as Profile;
    if (typeof profile?.playerProfileId !== "number") return { isOwner: false, canBlock: false };
    // مقایسه فقط با playerProfileId؛ هرگز با userId
    return { isOwner: profile.playerProfileId === playerProfileId, canBlock: profile.playerProfileId !== playerProfileId };
  } catch {
    return { isOwner: false, canBlock: false };
  }
}

// داده‌ی اجتماعی پروفایلِ بازدیدشده (PublicProfileDto)؛ فقط برای بازدیدکننده‌ی واردشده و به‌صورت fail-closed
async function resolveSocial(viewedProfileId: number, viewerProfileId: number, sessionToken: string): Promise<SocialProfile | null> {
  const response = await forwardToApi(`social/profiles/${viewedProfileId}`, {
    cache: "no-store",
    headers: { Cookie: `${AUTH_COOKIE_NAME}=${sessionToken}` },
  });
  if (!response.ok) return null;
  try {
    return (await response.json()) as SocialProfile;
  } catch {
    return null;
  }
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // شناسه‌ی نامعتبر (غیر عددی) صفحه‌ی 404 تمیز می‌گیرد
  if (!/^\d+$/.test(id)) notFound();

  let player: Player | null;
  try {
    player = await fetchPublic<Player>(`players/${id}`, 60);
  } catch {
    // قطعی بک‌اند: پیام محلی فارسی، بدون ردی خطا و بدون داده‌ی جعلی (به‌جای سقوط در ErrorBoundary سراسری)
    return (
      <div className="container narrow">
        <section className="panel player-public player-public-outage" aria-labelledby="player-unavailable-title">
          <h1 id="player-unavailable-title" className="h2">امکان دریافت اطلاعات بازیکن وجود ندارد</h1>
          <p className="muted">در حال حاضر دسترسی به سرور ممکن نیست. لطفاً کمی بعد دوباره تلاش کنید.</p>
          <Link href="/" className="btn btn-primary">بازگشت به خانه</Link>
        </section>
      </div>
    );
  }
  // نبودِ بازیکن (404 بک‌اند) همچنان به صفحه‌ی 404 می‌رود
  if (!player) notFound();

  // وضعیت مالکیت جدا از کش عمومی ۶۰ ثانیه‌ای محاسبه می‌شود؛ پاسخ کش‌شده هرگز داده‌ی بازدیدکننده ندارد
  const viewer = await resolveViewer(player.playerProfileId);
  const isOwner = viewer.isOwner;
  const level = skillLabel(player.skillLevel);

  // داده‌ی اجتماعی فقط برای بازدیدکننده‌ی واردشده خوانده می‌شود؛ مهمان بدون هیچ درخواست social
  let socialForViewer: SocialProfile | null = null;
  let viewerProfileId: number | null = null;
  if (await isSignedIn()) {
    const sessionToken = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
    if (sessionToken) {
      const meResponse = await forwardToApi("social/me", {
        cache: "no-store",
        headers: { Cookie: `${AUTH_COOKIE_NAME}=${sessionToken}` },
      });
      if (meResponse.ok) {
        try {
          const me = (await meResponse.json()) as SocialProfile;
          viewerProfileId = me.profileId;
          socialForViewer =
            me.profileId === player.playerProfileId
              ? me
              : await resolveSocial(player.playerProfileId, me.profileId, sessionToken);
        } catch {
          socialForViewer = null;
        }
      }
    }
  }

  return (
    <div className="container narrow">
      <article className="panel player-public stack-sm">
        <header className="player-public-header">
          <UserAvatar src={player.avatarUrl ?? null} name={player.name} size={72} />
          <div className="player-public-id">
            <h1 className="h2">{player.name}</h1>
            {level ? (
              <ul className="chips" aria-label="ویژگی‌های بازیکن">
                <li className="chip">{level}</li>
              </ul>
            ) : (
              <p className="muted small">سطحی ثبت نشده است.</p>
            )}
          </div>
        </header>

        <dl className="player-public-stats">
          <div className="player-public-stat">
            <dt>امتیاز</dt>
            <dd>
              {player.ratingCount
                ? `${player.ratingAverage.toLocaleString("fa-IR")} از ${player.ratingCount.toLocaleString("fa-IR")} رأی`
                : "هنوز امتیازی ندارد"}
            </dd>
          </div>
          <div className="player-public-stat">
            <dt>بازی‌های انجام‌شده</dt>
            <dd>{player.matchesPlayed.toLocaleString("fa-IR")}</dd>
          </div>
        </dl>

        <p className="player-public-actions">
          <ShareProfileButton />
          {isOwner ? (
            <span className="player-public-owner-links">
              <Link href="/profile" className="btn btn-primary">
                ویرایش پروفایل
              </Link>
              <Link href="/dashboard" className="btn btn-ghost">
                داشبورد
              </Link>
            </span>
          ) : null}
        </p>

        {isOwner ? (
          <section className="player-public-owner" aria-label="آمار بازی شما">
            <PlayerStatsCard />
          </section>
        ) : null}

        <section aria-label="پست‌ها و پیگیری" className="player-public-social">
          <PlayerSocialSection profileId={player.playerProfileId} viewerProfileId={viewerProfileId} social={socialForViewer} />
        </section>

        <footer className="player-public-footer small muted">
          {viewer.canBlock ? <BlockButton playerProfileId={player.playerProfileId} /> : null}
          <Link href="/friends/blocked">فهرست مسدودشده‌ها</Link>
        </footer>
      </article>
    </div>
  );
}
