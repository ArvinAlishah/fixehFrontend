import { AdminConsole } from "@/components/admin/admin-console";
import { PageHead } from "@/components/admin/panel/admin-ui";

export default function AdminRequestsPage() {
  return (
    <>
      <PageHead title="درخواست‌ها و تأییدها" subtitle="درخواست اجاره‌داری و صف بررسی آگهی‌ها (تأیید باشگاه‌ها از «باشگاه‌ها و زمین‌ها» انجام می‌شود)" />
      <AdminConsole />
    </>
  );
}
