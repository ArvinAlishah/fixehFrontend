import "server-only";
import { redirect } from "next/navigation";
import { ADMIN_ROLES } from "./admin";
import { OWNER_ROLE } from "./owner";
import { requireSessionRoles } from "./session-roles";

export type AdminGate =
  | { kind: "admin" }
  | { kind: "switch-role"; role: string }
  | { kind: "forbidden" };

const ADMIN_LOGIN_PATH = "/login?next=/admin";

export async function resolveAdminGate(): Promise<AdminGate> {
  const { gate } = await resolveAdminAccess();
  return gate;
}

export async function resolveAdminAccess(): Promise<{ gate: AdminGate; isSuperAdmin: boolean }> {
  const { currentRole, roles } = await requireSessionRoles(ADMIN_LOGIN_PATH);
  const isSuperAdmin = currentRole === "SuperAdmin";
  if (currentRole !== null && ADMIN_ROLES.includes(currentRole)) {
    return { gate: { kind: "admin" }, isSuperAdmin };
  }

  const adminRole = roles.find((role) => ADMIN_ROLES.includes(role));
  if (adminRole) return { gate: { kind: "switch-role", role: adminRole }, isSuperAdmin: false };
  if (currentRole === OWNER_ROLE) redirect("/panel");

  return { gate: { kind: "forbidden" }, isSuperAdmin: false };
}
