import "server-only";
import { redirect } from "next/navigation";
import { forwardToApi } from "./api";
import { ADMIN_ROLES } from "./admin";
import { readApiError } from "./errors";
import { getSessionToken } from "./session";

export type AdminGate =
  | { kind: "admin" }
  | { kind: "switch-role"; role: string }
  | { kind: "forbidden" };

type RolesResponse = { currentRole: string | null; roles: string[] };

const ADMIN_LOGIN_PATH = "/login?next=/admin";

export async function resolveAdminGate(): Promise<AdminGate> {
  const token = await getSessionToken();
  if (!token) redirect(ADMIN_LOGIN_PATH);

  const response = await forwardToApi("auth/roles", {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (response.status === 401) redirect(ADMIN_LOGIN_PATH);
  if (!response.ok) throw await readApiError(response);

  const { currentRole, roles } = (await response.json()) as RolesResponse;
  if (currentRole !== null && ADMIN_ROLES.includes(currentRole)) return { kind: "admin" };

  const adminRole = roles.find((role) => ADMIN_ROLES.includes(role));
  if (adminRole) return { kind: "switch-role", role: adminRole };

  return { kind: "forbidden" };
}
