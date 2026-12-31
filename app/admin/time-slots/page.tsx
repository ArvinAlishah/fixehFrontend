import { TimeSlotsAdmin } from "@/components/admin/panel/time-slots-admin";
import { resolveAdminAccess } from "@/lib/admin-server";

export default async function AdminTimeSlotsPage() {
  const { isSuperAdmin } = await resolveAdminAccess();
  return <TimeSlotsAdmin canManage={isSuperAdmin} />;
}
