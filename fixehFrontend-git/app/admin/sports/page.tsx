import { SportsView } from "@/components/admin/panel/sports-view";
import { resolveAdminAccess } from "@/lib/admin-server";

export default async function AdminSportsPage() {
  const { isSuperAdmin } = await resolveAdminAccess();
  return <SportsView canManage={isSuperAdmin} />;
}
