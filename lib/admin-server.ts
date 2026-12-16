import "server-only";
import { ADMIN_ROLES } from "./admin";
import { requireSessionRoles } from "./session-roles";

export type AdminGate =
  | { kind: "admin" }
  | { kind: "switch-role"; role: string }
  | { kind: "forbidden" };

const ADMIN_LOGIN_PATH = "/login?next=/admin";

export async function resolveAdminGate(): Promise<AdminGate> {
  const { currentRole, roles } = await requireSessionRoles(ADMIN_LOGIN_PATH);
  if (currentRole !== null && ADMIN_ROLES.includes(currentRole)) return { kind: "admin" };

  const adminRole = roles.find((role) => ADMIN_ROLES.includes(role));
  if (adminRole) return { kind: "switch-role", role: adminRole };

  return { kind: "forbidden" };
}
