import { CLUB_STATUS } from "@/lib/labels";

type ClubStatusBadgeProps = {
  status: number | null;
};

export function ClubStatusBadge({ status }: ClubStatusBadgeProps) {
  if (status === null) {
    return <span className="badge badge-neutral">بدون باشگاه</span>;
  }

  const meta = CLUB_STATUS[status];
  if (!meta) {
    return <span className="badge badge-neutral">نامشخص</span>;
  }

  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}
