import { LogoutButton } from "@/components/logout-button";
import type { RentalOwner } from "@/lib/types";

type OwnerPendingCardProps = {
  profile: RentalOwner;
};

export function OwnerPendingCard({ profile }: OwnerPendingCardProps) {
  return (
    <div className="panel form-stack">
      <div className="stack-sm">
        <span className={`badge badge-${profile.isVerified ? "success" : "warning"}`}>
          {profile.isVerified ? "تأیید شده" : "در انتظار تأیید"}
        </span>
        <p className="muted">
          {profile.isVerified
            ? "حساب شما تأیید شده است. برای ورود به پنل، از حساب خود خارج و دوباره وارد شوید."
            : "درخواست اجاره‌دهندگی شما ثبت شده و پس از بررسی مدیریت، نتیجه به شما اعلام می‌شود."}
        </p>
      </div>

      <dl className="facts">
        <div>
          <dt>نام کسب‌وکار</dt>
          <dd>{profile.businessName}</dd>
        </div>
        <div>
          <dt>شماره تماس</dt>
          <dd dir="ltr">{profile.contactNumber}</dd>
        </div>
      </dl>

      <LogoutButton />
    </div>
  );
}
