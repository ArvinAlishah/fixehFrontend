import { FooterAdmin } from "@/components/admin/panel/footer-admin";
import { resolveAdminAccess } from "@/lib/admin-server";

export default async function AdminFooterPage() {
  const { isSuperAdmin } = await resolveAdminAccess();
  return <FooterAdmin canManage={isSuperAdmin} />;
}
